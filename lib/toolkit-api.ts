// Toolkit: a directory of agent tools in eight fixed categories, added by builders and ranked by their upvotes.
// Routes are spread into the one dispatcher in lib/server.ts; the read functions are also used by server-rendered pages.
import { profiles, toolkit, toolkitVotes, type ToolkitTool } from './db.ts';
import { body, fail, json, limit, requireAuthor, requireProfile, sessionProfile, type Route } from './http.ts';
import { publicUser, type PublicUser } from './community-api.ts';
import {
  AGENTS, githubRepo, isToolCategory, linkKey, SEED_HANDLE, slug, TOOL_CATEGORIES, TOOL_SEED, toolOrder,
  type ToolCategory, type ToolSort,
} from './toolkit.ts';

const NEW_FOR = 14 * 864e5;

let seeded: Promise<unknown> | null = null;
export function ensureToolkit() {
  return (seeded ??= (async () => {
    const owner = await profiles.findOne({ handle: SEED_HANDLE }, { projection: { _id: 1 } });
    const now = new Date();
    await toolkit.bulkWrite(TOOL_SEED.map(({ id, ...t }) => ({
      updateOne: {
        filter: { _id: id }, upsert: true,
        update: { $setOnInsert: { ...t, linkKey: linkKey(t.link)!, repo: githubRepo(t.link), votes: 0, addedBy: owner?._id ?? null, createdAt: now } },
      },
    })), { ordered: false });
  })().catch((e) => { seeded = null; throw e; }));
}

const handlesFor = async (ids: (string | null)[]) => {
  const list = await profiles.find({ _id: { $in: ids.filter((x): x is string => !!x) } }).toArray();
  return new Map(list.map((p) => [p._id, publicUser(p)]));
};

export type ToolRow = {
  id: string; name: string; link: string; repo: string | null; cat: ToolCategory; catLabel: string; summary: string;
  works: string[]; license: string; install: string; votes: number; voted: boolean; isNew: boolean;
  addedBy: PublicUser | null; createdAt: string;
};
const row = (t: ToolkitTool, adders: Map<string, PublicUser>, voted: Set<string>): ToolRow => ({
  id: t._id, name: t.name, link: t.link, repo: t.repo, cat: t.cat, catLabel: TOOL_CATEGORIES[t.cat].label, summary: t.summary,
  works: t.works, license: t.license, install: t.install, votes: t.votes, voted: voted.has(t._id),
  isNew: Date.now() - t.createdAt.getTime() < NEW_FOR, addedBy: t.addedBy ? adders.get(t.addedBy) ?? null : null,
  createdAt: t.createdAt.toISOString(),
});
const votedBy = async (userId: string | undefined, ids: string[]) => new Set(userId
  ? (await toolkitVotes.find({ userId, toolId: { $in: ids } }, { projection: { toolId: 1 } }).toArray()).map((v) => v.toolId)
  : []);
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The directory: tools in one category (or all), searched and ranked, plus how many each category holds. */
export async function directory(o: { cat: ToolCategory | null; sort: ToolSort; q: string; viewerId?: string }) {
  await ensureToolkit();
  const live = { removed: { $ne: true } };
  const q = o.q.trim().slice(0, 80);
  const re = q ? new RegExp(escape(q), 'i') : null;
  const [list, counts] = await Promise.all([
    // ponytail: unindexed regex search over a small collection; add a text index when it grows past a few thousand.
    toolkit.find({ ...live, ...(o.cat ? { cat: o.cat } : {}), ...(re ? { $or: [{ name: re }, { summary: re }, { repo: re }] } : {}) }).limit(500).toArray(),
    toolkit.aggregate<{ _id: ToolCategory; n: number }>([{ $match: live }, { $group: { _id: '$cat', n: { $sum: 1 } } }]).toArray(),
  ]);
  const [adders, voted] = await Promise.all([handlesFor(list.map((t) => t.addedBy)), votedBy(o.viewerId, list.map((t) => t._id))]);
  const byCat = Object.fromEntries(counts.map((c) => [c._id, c.n])) as Partial<Record<ToolCategory, number>>;
  return {
    tools: toolOrder(list.map((t) => row(t, adders, voted)), o.sort),
    counts: { all: counts.reduce((a, c) => a + c.n, 0), ...byCat },
  };
}
export type Directory = Awaited<ReturnType<typeof directory>>;

/** A tool's page: the tool, reasons left with upvotes, others in its category and what its upvoters also upvoted. */
export async function toolPage(id: string, viewerId?: string) {
  await ensureToolkit();
  const t = await toolkit.findOne({ _id: id, removed: { $ne: true } });
  if (!t) return null;
  const [notes, voters, sameCat, mine] = await Promise.all([
    toolkitVotes.find({ toolId: id, note: { $ne: '' } }).sort({ createdAt: -1 }).limit(50).toArray(),
    toolkitVotes.find({ toolId: id }, { projection: { userId: 1 } }).limit(1000).toArray(),
    toolkit.find({ cat: t.cat, _id: { $ne: id }, removed: { $ne: true } }).sort({ votes: -1, createdAt: -1 }).limit(4).toArray(),
    viewerId ? toolkitVotes.findOne({ _id: `${id}:${viewerId}` }) : null,
  ]);
  const co = await toolkitVotes.aggregate<{ _id: string; n: number }>([
    { $match: { userId: { $in: voters.map((v) => v.userId) }, toolId: { $ne: id } } },
    { $group: { _id: '$toolId', n: { $sum: 1 } } }, { $sort: { n: -1, _id: 1 } }, { $limit: 3 },
  ]).toArray();
  const alsoTools = co.length ? await toolkit.find({ _id: { $in: co.map((c) => c._id) }, removed: { $ne: true } }).toArray() : [];
  const people = await handlesFor([t.addedBy, ...notes.map((n) => n.userId)]);
  return {
    tool: row(t, people, new Set(mine ? [id] : [])),
    myNote: mine?.note ?? '',
    notes: notes.map((n) => ({ user: people.get(n.userId) ?? null, text: n.note })).filter((n) => n.user?.handle),
    sameCat: sameCat.map((x) => ({ id: x._id, name: x.name, summary: x.summary, votes: x.votes })),
    alsoUpvoted: co.map((c) => alsoTools.find((x) => x._id === c._id)).filter((x): x is ToolkitTool => !!x)
      .map((x) => ({ id: x._id, name: x.name, catLabel: TOOL_CATEGORIES[x.cat].label })),
  };
}
export type ToolPage = NonNullable<Awaited<ReturnType<typeof toolPage>>>;

async function duplicateOf(key: string) {
  const t = await toolkit.findOne({ linkKey: key });
  return t ? { id: t._id, name: t.name, removed: !!t.removed } : null;
}

const ghCache = new Map<string, { name: string; summary: string; license: string } | null>();
/** Name, description and license from the GitHub API, to pre-fill the add form. Null when GitHub can't say. */
async function fromGithub(repo: string) {
  if (ghCache.has(repo)) return ghCache.get(repo)!;
  let out: { name: string; summary: string; license: string } | null = null;
  try {
    // ponytail: unauthenticated API (60 requests/hour per server IP); add a token if pre-fill starts failing.
    const r = await fetch(`https://api.github.com/repos/${repo}`, { headers: { accept: 'application/vnd.github+json', 'user-agent': 'agentusage.app' }, signal: AbortSignal.timeout(5000) });
    if (r.ok) {
      const g = await r.json() as { name: string; description: string | null; license: { spdx_id: string } | null };
      const lic = g.license?.spdx_id;
      out = { name: g.name, summary: (g.description ?? '').trim().slice(0, 140), license: lic && lic !== 'NOASSERTION' ? lic : '' };
    }
  } catch { /* the form still works without pre-fill */ }
  if (ghCache.size > 500) ghCache.clear();
  ghCache.set(repo, out);
  return out;
}

const recount = async (toolId: string) =>
  toolkit.updateOne({ _id: toolId }, { $set: { votes: await toolkitVotes.countDocuments({ toolId }) } });

export const toolkitRoutes: Route[] = [
  ['GET', /^\/api\/toolkit$/, async (req, url) => {
    const q = url.searchParams;
    const cat = q.get('cat');
    return json(await directory({
      cat: isToolCategory(cat) ? cat : null, sort: q.get('sort') === 'new' ? 'new' : 'top', q: q.get('q') ?? '',
      viewerId: (await sessionProfile(req))?._id,
    }));
  }],
  ['GET', /^\/api\/toolkit\/check$/, async (req, url) => {
    await requireProfile(req);
    await ensureToolkit();
    const link = String(url.searchParams.get('link') ?? '');
    const key = linkKey(link);
    if (!key) return json({ duplicate: null, prefill: null });
    const dupe = await duplicateOf(key);
    const repo = githubRepo(link);
    return json({ duplicate: dupe, prefill: !dupe && repo ? await fromGithub(repo) : null });
  }],
  ['POST', /^\/api\/toolkit$/, async (req) => {
    const u = await requireAuthor(req);
    await ensureToolkit();
    const b = await body(req);
    const link = String(b.link ?? '').trim();
    const key = linkKey(link) ?? fail(400, "Add the tool's https link: a GitHub repository or its official page");
    const name = String(b.name ?? '').trim().replace(/\s+/g, ' ');
    if (name.length < 2 || name.length > 40) fail(400, 'Give it a name (2 to 40 characters)');
    const summary = String(b.summary ?? '').trim().replace(/\s+/g, ' ');
    if (summary.length < 10 || summary.length > 140) fail(400, 'Say what it does in one line (10 to 140 characters)');
    if (!isToolCategory(b.cat)) fail(400, 'Pick one of the eight categories');
    const dupe = await duplicateOf(key);
    if (dupe) fail(409, dupe.removed ? 'That link was removed from the Toolkit' : `${dupe.name} is already in the Toolkit`);
    await limit(u._id, 'toolkit-add', 3, 86400);
    const base = slug(name);
    const t: ToolkitTool = {
      // `add` is the add page's URL, so a tool can't take it.
      _id: base === 'add' || (await toolkit.findOne({ _id: base }, { projection: { _id: 1 } })) ? `${base}-${Date.now().toString(36)}` : base,
      name, link, linkKey: key, repo: githubRepo(link), cat: b.cat, summary,
      works: (Array.isArray(b.works) ? b.works : []).map(String).filter((w: string) => (AGENTS as readonly string[]).includes(w)),
      license: String(b.license ?? '').trim().slice(0, 40), install: String(b.install ?? '').trim().slice(0, 500),
      votes: 0, addedBy: u._id, createdAt: new Date(),
    };
    try { await toolkit.insertOne(t); } catch (err) {
      if ((err as { code?: number }).code === 11000) fail(409, `${name} is already in the Toolkit`);
      throw err;
    }
    return json({ id: t._id, name: t.name, catLabel: TOOL_CATEGORIES[t.cat].label });
  }],
  ['PUT', /^\/api\/toolkit\/([\w-]+)\/vote$/, async (req, _u, [id]) => {
    const u = await requireAuthor(req);
    await limit(u._id, 'toolkit-vote', 300, 3600);
    if (!(await toolkit.findOne({ _id: id, removed: { $ne: true } }, { projection: { _id: 1 } }))) fail(404, 'That tool is gone');
    const b = await body(req);
    // A plain upvote (no `note`) keeps any reason saved earlier.
    const note = b.note === undefined ? undefined : String(b.note).trim().replace(/\s+/g, ' ').slice(0, 140);
    const insert = { toolId: id, userId: u._id, createdAt: new Date() };
    const v = await toolkitVotes.findOneAndUpdate(
      { _id: `${id}:${u._id}` },
      note === undefined ? { $setOnInsert: { ...insert, note: '' } } : { $set: { note }, $setOnInsert: insert },
      { upsert: true, returnDocument: 'after' },
    );
    await recount(id);
    return json({ voted: true, votes: (await toolkit.findOne({ _id: id }))!.votes, note: v?.note ?? '' });
  }],
  ['DELETE', /^\/api\/toolkit\/([\w-]+)\/vote$/, async (req, _u, [id]) => {
    const u = await requireProfile(req);
    await toolkitVotes.deleteOne({ _id: `${id}:${u._id}` });
    await recount(id);
    return json({ voted: false, votes: (await toolkit.findOne({ _id: id }))?.votes ?? 0, note: '' });
  }],
];
