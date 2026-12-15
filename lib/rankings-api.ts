// Rankings: community votes on models and coding tools, next to their share of reported tokens.
// Routes are spread into the one dispatcher in lib/server.ts; the read functions are also used by server-rendered pages.
import { ballot, ballotVotes, profiles, records, type BallotEntry } from './db.ts';
import { body, fail, json, limit, requireAuthor, requireProfile, sessionProfile, type Route } from './http.ts';
import { periodRange, PROVIDER_NAME, type Provider } from './data.ts';
import { publicUser, type PublicUser } from './community-api.ts';
import { safeUrl } from './richtext.ts';
import {
  CATEGORIES, inCategory, modelKey, monthKey, nameKey, rankOrder, SEED, TOOL_KIND, usd,
  type Category, type EntryKind, type ToolKind, type Weights,
} from './rankings.ts';

export type RankPeriod = 'month' | 'all';
const DAY = 864e5;
const NEW_FOR = 14 * DAY;

// ---- seed: the boards start with the models and tools people already report ----

let seeded: Promise<unknown> | null = null;
export function ensureBallot() {
  return (seeded ??= ballot.bulkWrite(SEED.map(({ id, ...e }) => ({
    updateOne: {
      filter: { _id: id }, upsert: true,
      update: { $setOnInsert: { ...e, nameKey: nameKey(e.name), priceIn: null, priceOut: null, addedBy: null, createdAt: new Date('2026-10-01T00:00:00Z') } },
    },
  })), { ordered: false }).catch((e) => { seeded = null; throw e; }));
}

// ---- usage: who runs what, from reported tokens ----

type Usage = { tokens: number; users: Set<string> };
const bump = (map: Map<string, Usage>, key: string, tokens: number, users: string[]) => {
  const u = map.get(key) ?? { tokens: 0, users: new Set<string>() };
  u.tokens += tokens; users.forEach((x) => u.users.add(x));
  map.set(key, u);
};

/** Tokens and builders per entry for a date range, plus the grand total of reported tokens in it. */
async function usageFor(entries: BallotEntry[], from: string, to: string) {
  const rows = await records.aggregate<{ _id: { m: string; p: string }; t: number; u: string[] }>([
    { $match: { date: from ? { $gte: from, $lte: to } : { $lte: to } } },
    { $group: { _id: { m: '$model', p: '$provider' }, t: { $sum: '$total' }, u: { $addToSet: '$userId' } } },
  ]).toArray();
  const byAlias = new Map<string, string>();
  for (const e of entries) for (const a of e.aliases ?? []) byAlias.set(a, e._id);
  const byProvider = new Map(entries.filter((e) => e.provider).map((e) => [e.provider!, e._id]));
  const usage = new Map<string, Usage>();
  /** Tool id → model id → tokens, and model id → tool provider → tokens. */
  const pairs = new Map<string, Map<string, number>>();
  let total = 0;
  for (const r of rows) {
    total += r.t;
    const modelId = byAlias.get(modelKey(r._id.m));
    const toolId = byProvider.get(r._id.p);
    if (modelId) bump(usage, modelId, r.t, r.u);
    if (toolId) bump(usage, toolId, r.t, r.u);
    const pair = (a: string, b: string) => { const m = pairs.get(a) ?? new Map<string, number>(); m.set(b, (m.get(b) ?? 0) + r.t); pairs.set(a, m); };
    if (toolId) pair(toolId, modelId ?? `raw:${r._id.m}`);
    if (modelId) pair(modelId, `tool:${r._id.p}`);
  }
  return { usage, total, pairs };
}

const range = (period: RankPeriod) => periodRange(period);
const handlesFor = async (ids: (string | null)[]) => {
  const list = await profiles.find({ _id: { $in: ids.filter((x): x is string => !!x) } }).toArray();
  return new Map(list.map((p) => [p._id, publicUser(p)]));
};

export type RankRow = {
  id: string; name: string; maker: string; kind: EntryKind; license: string; open: boolean; toolKind: string | null;
  votes: number; voted: boolean; share: number; builders: number; price: string | null; topModel: string | null;
  isNew: boolean; addedBy: PublicUser | null; createdAt: string;
};

const entryRow = (e: BallotEntry, extra: Omit<RankRow, 'id' | 'name' | 'maker' | 'kind' | 'license' | 'open' | 'toolKind' | 'price' | 'isNew' | 'addedBy' | 'createdAt'>, adders: Map<string, PublicUser>): RankRow => ({
  id: e._id, name: e.name, maker: e.maker, kind: e.kind,
  license: e.kind === 'model' ? (e.weights === 'open' ? 'Open weights' : 'Proprietary') : e.openSource ? 'Open source' : TOOL_KIND[e.toolKind ?? 'cli'],
  open: e.kind === 'model' ? e.weights === 'open' : !!e.openSource,
  toolKind: e.toolKind ? TOOL_KIND[e.toolKind] : null,
  price: e.priceIn != null && e.priceOut != null ? `${usd(e.priceIn)} / ${usd(e.priceOut)}` : null,
  isNew: !!e.addedBy && Date.now() - e.createdAt.getTime() < NEW_FOR,
  addedBy: e.addedBy ? adders.get(e.addedBy) ?? null : null,
  createdAt: e.createdAt.toISOString(),
  ...extra,
});

/** One category's board: every eligible entry with its votes and usage, ranked. */
export async function board(o: { category: Category; period: RankPeriod; sort: 'votes' | 'usage'; viewerId?: string }) {
  await ensureBallot();
  const kind = CATEGORIES[o.category].kind;
  const all = await ballot.find({ removed: { $ne: true } }).toArray();
  const entries = all.filter((e) => inCategory(e, o.category));
  const { from, to } = range(o.period);
  const month = monthKey();
  const [{ usage, total, pairs }, counts, mine, adders] = await Promise.all([
    usageFor(all, from, to),
    ballotVotes.aggregate<{ _id: string; n: number }>([
      { $match: { category: o.category, ...(o.period === 'month' ? { month } : {}) } },
      { $group: { _id: '$entryId', n: { $sum: 1 } } },
    ]).toArray(),
    o.viewerId ? ballotVotes.findOne({ _id: `${month}:${o.category}:${o.viewerId}` }) : null,
    handlesFor(entries.map((e) => e.addedBy)),
  ]);
  const votes = new Map(counts.map((c) => [c._id, c.n]));
  const names = new Map(all.map((e) => [e._id, e.name]));
  const rows = entries.map((e) => {
    const u = usage.get(e._id);
    const top = kind === 'tool' ? [...(pairs.get(e._id) ?? new Map()).entries()].sort((a, b) => b[1] - a[1])[0]?.[0] : null;
    return entryRow(e, {
      votes: votes.get(e._id) ?? 0, voted: mine?.entryId === e._id,
      share: total ? (u?.tokens ?? 0) / total : 0, builders: u?.users.size ?? 0,
      topModel: top ? (top.startsWith('raw:') ? top.slice(4) : names.get(top) ?? null) : null,
    }, adders);
  });
  return {
    rows: rankOrder(rows, o.sort), totalVotes: [...votes.values()].reduce((a, n) => a + n, 0),
    totalTokens: total, myVote: mine?.entryId ?? null, month, label: range(o.period).label,
  };
}
export type Board = Awaited<ReturnType<typeof board>>;

/** Share of reported tokens per model over the last 8 weeks (7-day buckets ending today): top 5 models + everything else. */
export async function modelTrend() {
  await ensureBallot();
  const now = new Date();
  const start = new Date(now.getTime() - 55 * DAY).toISOString().slice(0, 10);
  const [entries, rows] = await Promise.all([
    ballot.find({ kind: 'model', removed: { $ne: true } }).toArray(),
    records.aggregate<{ _id: { d: string; m: string }; t: number }>([
      { $match: { date: { $gte: start } } },
      { $group: { _id: { d: '$date', m: '$model' }, t: { $sum: '$total' } } },
    ]).toArray(),
  ]);
  const byAlias = new Map<string, BallotEntry>();
  for (const e of entries) for (const a of e.aliases ?? []) byAlias.set(a, e);
  const weeks = Array.from({ length: 8 }, (_, i) => {
    const s = new Date(now.getTime() - (55 - i * 7) * DAY);
    return { from: s.toISOString().slice(0, 10), label: s.toLocaleString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }), total: 0, by: new Map<string, number>() };
  });
  const sums = new Map<string, number>();
  for (const r of rows) {
    const w = [...weeks].reverse().find((x) => r._id.d >= x.from);
    if (!w) continue;
    const id = byAlias.get(modelKey(r._id.m))?._id ?? 'other';
    w.total += r.t;
    w.by.set(id, (w.by.get(id) ?? 0) + r.t);
    if (id !== 'other') sums.set(id, (sums.get(id) ?? 0) + r.t);
  }
  const top = [...sums.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id]) => id);
  const names = new Map(entries.map((e) => [e._id, e.name]));
  const series = [...top.map((id) => ({ id, name: names.get(id)! })), { id: 'other', name: 'Everything else' }];
  const max = Math.max(1, ...weeks.map((w) => w.total));
  return {
    series,
    weeks: weeks.map((w) => ({
      label: w.label, total: w.total, height: w.total / max,
      parts: series.map((s) => {
        const v = s.id === 'other' ? w.total - top.reduce((a, id) => a + (w.by.get(id) ?? 0), 0) : w.by.get(s.id) ?? 0;
        return w.total ? v / w.total : 0;
      }),
    })),
    lastWeekTotal: weeks[7].total,
  };
}

/** An entry's page: its standing in each category, usage, what it's run with, and why people voted for it. */
export async function entryPage(id: string, viewerId?: string) {
  await ensureBallot();
  const e = await ballot.findOne({ _id: id, removed: { $ne: true } });
  if (!e) return null;
  const cats = (Object.keys(CATEGORIES) as Category[]).filter((c) => inCategory(e, c));
  const { from, to } = range('month');
  const month = monthKey();
  const [boards, all, notes, adders] = await Promise.all([
    Promise.all(cats.map((c) => board({ category: c, period: 'month', sort: 'votes', viewerId }))),
    ballot.find({ removed: { $ne: true } }).toArray(),
    ballotVotes.find({ entryId: id, month, note: { $ne: '' } }).sort({ updatedAt: -1 }).limit(50).toArray(),
    handlesFor([e.addedBy]),
  ]);
  const { usage, total, pairs } = await usageFor(all, from, to);
  const names = new Map(all.map((x) => [x._id, x.name]));
  const split = [...(pairs.get(id) ?? new Map<string, number>()).entries()].sort((a, b) => b[1] - a[1]);
  const splitTotal = split.reduce((a, [, v]) => a + v, 0) || 1;
  const runWith = split.slice(0, 5).map(([k, v]) => ({
    name: k.startsWith('tool:') ? PROVIDER_NAME[k.slice(5) as Provider] ?? k.slice(5) : k.startsWith('raw:') ? k.slice(4) : names.get(k) ?? k,
    pct: Math.round((v / splitTotal) * 100),
  }));
  // A voter "uses it" when their reported tokens this month include this entry.
  const voters = await handlesFor(notes.map((n) => n.userId));
  const users = usage.get(id)?.users ?? new Set<string>();
  const row = boards[0].rows.find((r) => r.id === id)!;
  return {
    entry: { ...row, link: e.link, addedBy: e.addedBy ? adders.get(e.addedBy) ?? null : null },
    standings: cats.map((c, i) => {
      const r = boards[i].rows.findIndex((x) => x.id === id);
      return { category: c, label: CATEGORIES[c].title, rank: r + 1, of: boards[i].rows.length, votes: boards[i].rows[r].votes, voted: boards[i].rows[r].voted };
    }),
    share: total ? (usage.get(id)?.tokens ?? 0) / total : 0, builders: users.size, runWith, monthLabel: range('month').label,
    notes: notes.map((n) => ({ user: voters.get(n.userId) ?? null, category: CATEGORIES[n.category].label, text: n.note, usesIt: users.has(n.userId) }))
      .filter((n) => n.user),
  };
}
export type EntryPage = NonNullable<Awaited<ReturnType<typeof entryPage>>>;

export async function myVotes(userId: string) {
  const month = monthKey();
  const list = await ballotVotes.find({ month, userId }).toArray();
  return { month, votes: Object.fromEntries(list.map((v) => [v.category, { entryId: v.entryId, note: v.note }])) as Partial<Record<Category, { entryId: string; note: string }>> };
}

/** The ballot for the vote screen: every entry per category, with whether the viewer reported using it this month. */
export async function ballotFor(viewerId?: string) {
  await ensureBallot();
  const all = await ballot.find({ removed: { $ne: true } }).sort({ name: 1 }).toArray();
  const { from, to } = range('month');
  const { usage } = await usageFor(all, from, to);
  return Object.fromEntries((Object.keys(CATEGORIES) as Category[]).map((c) => [c, all.filter((e) => inCategory(e, c)).map((e) => ({
    id: e._id, name: e.name,
    meta: `${e.maker} · ${e.kind === 'model' ? (e.weights === 'open' ? 'Open weights' : 'Proprietary') : TOOL_KIND[e.toolKind ?? 'cli'] + (e.openSource ? ', open source' : '')}`,
    usesIt: !!viewerId && !!usage.get(e._id)?.users.has(viewerId),
    tokens: usage.get(e._id)?.tokens ?? 0,
  })).sort((a, b) => Number(b.usesIt) - Number(a.usesIt) || b.tokens - a.tokens || a.name.localeCompare(b.name))])) as Record<Category, { id: string; name: string; meta: string; usesIt: boolean; tokens: number }[]>;
}

async function duplicateOf(kind: EntryKind, name: string) {
  const e = await ballot.findOne({ kind, nameKey: nameKey(name), removed: { $ne: true } });
  if (!e) return null;
  const by = e.addedBy ? (await handlesFor([e.addedBy])).get(e.addedBy) : null;
  return { id: e._id, name: e.name, addedBy: by?.handle ?? null };
}

const price = (v: unknown) => {
  if (v === '' || v == null) return null;
  const n = Number(String(v).replace(/^\$/, ''));
  if (!Number.isFinite(n) || n < 0 || n > 1000) fail(400, 'Prices are dollars per 1M tokens, like 2.50');
  return Math.round(n * 1000) / 1000;
};

export const rankingRoutes: Route[] = [
  ['GET', /^\/api\/rankings$/, async (req, url) => {
    const q = url.searchParams;
    const category = (q.get('category') ?? 'paid') as Category;
    if (!CATEGORIES[category]) fail(400, 'Unknown category');
    return json(await board({
      category, period: q.get('period') === 'all' ? 'all' : 'month', sort: q.get('sort') === 'usage' ? 'usage' : 'votes',
      viewerId: (await sessionProfile(req))?._id,
    }));
  }],
  ['GET', /^\/api\/rankings\/ballot$/, async (req) => {
    const u = await requireProfile(req);
    return json({ ballot: await ballotFor(u._id), ...(await myVotes(u._id)) });
  }],
  ['PUT', /^\/api\/rankings\/votes$/, async (req) => {
    const u = await requireAuthor(req);
    await limit(u._id, 'rank-vote', 120, 3600);
    const b = await body(req);
    const category = String(b.category) as Category;
    if (!CATEGORIES[category]) fail(400, 'Unknown category');
    const e = await ballot.findOne({ _id: String(b.entryId ?? ''), removed: { $ne: true } });
    if (!e || !inCategory(e, category)) fail(400, "That isn't on this category's ballot");
    const note = String(b.note ?? '').trim().slice(0, 140);
    const month = monthKey(), now = new Date();
    await ballotVotes.updateOne(
      { _id: `${month}:${category}:${u._id}` },
      { $set: { entryId: e!._id, note, updatedAt: now }, $setOnInsert: { month, category, userId: u._id, createdAt: now } },
      { upsert: true },
    );
    return json(await myVotes(u._id));
  }],
  ['DELETE', /^\/api\/rankings\/votes\/(paid|open|value|tool)$/, async (req, _u, [category]) => {
    const u = await requireProfile(req);
    await ballotVotes.deleteOne({ _id: `${monthKey()}:${category}:${u._id}` });
    return json(await myVotes(u._id));
  }],
  ['GET', /^\/api\/rankings\/entries\/check$/, async (_req, url) => {
    const kind = url.searchParams.get('kind') === 'tool' ? 'tool' : 'model';
    const name = String(url.searchParams.get('name') ?? '').trim();
    return json({ duplicate: name.length > 1 ? await duplicateOf(kind, name) : null });
  }],
  ['POST', /^\/api\/rankings\/entries$/, async (req) => {
    const u = await requireAuthor(req);
    await ensureBallot();
    const b = await body(req);
    const kind: EntryKind = b.kind === 'tool' ? 'tool' : 'model';
    const name = String(b.name ?? '').trim().replace(/\s+/g, ' ');
    const maker = String(b.maker ?? '').trim();
    if (name.length < 2 || name.length > 60) fail(400, 'Give it a name (2 to 60 characters)');
    if (!maker || maker.length > 40) fail(400, 'Say who makes it');
    const link = safeUrl(String(b.link ?? '').trim());
    if (!link || !link.startsWith('https://')) fail(400, "Add the official https link, so others can check it's real");
    const dupe = await duplicateOf(kind, name);
    if (dupe) fail(409, `${dupe.name} is already on the ballot`);
    await limit(u._id, 'rank-add', 3, 86400);
    const weights: Weights = b.weights === 'open' ? 'open' : 'proprietary';
    const toolKind: ToolKind = (['cli', 'editor', 'router'] as const).includes(b.toolKind) ? b.toolKind : 'cli';
    const key = modelKey(name.replace(/\s+/g, '-'));
    const id = `${key}${await ballot.countDocuments({ _id: { $regex: `^${key}(-\\d+)?$` } }) ? `-${Date.now().toString(36)}` : ''}`;
    const e: BallotEntry = {
      _id: id, kind, name, nameKey: nameKey(name), maker, link: link!, addedBy: u._id, createdAt: new Date(),
      ...(kind === 'model'
        ? { weights, aliases: [key], priceIn: price(b.priceIn), priceOut: price(b.priceOut) }
        : { toolKind, openSource: !!b.openSource }),
    };
    try { await ballot.insertOne(e); } catch (err) {
      if ((err as { code?: number }).code === 11000) fail(409, `${name} is already on the ballot`);
      throw err;
    }
    return json({ id: e._id, name: e.name });
  }],
];
