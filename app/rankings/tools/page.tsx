import type { Metadata } from 'next';
import { headers } from 'next/headers';
import Link from 'next/link';
import { AddLink, BoardTable, pct, RankingsTop, SegLinks } from '@/components/Rankings';
import { sessionProfile } from '@/lib/http';
import { board } from '@/lib/rankings-api';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Coding tools · Rankings · Agent Usage',
  description: 'The coding agents and CLIs builders vote for, next to how much of the reported usage runs through each.',
  alternates: { canonical: '/rankings/tools' },
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';
const KINDS = [['', 'All'], ['cli', 'CLI'], ['editor', 'Editors'], ['router', 'Routers'], ['oss', 'Open source']] as const;

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const sort = one(sp.sort) === 'usage' ? 'usage' : 'votes';
  const period = one(sp.period) === 'all' ? 'all' : 'month';
  const kind = KINDS.some(([k]) => k === one(sp.kind)) ? one(sp.kind) : '';
  const href = (o: { sort?: string; period?: string; kind?: string }) => {
    const q = new URLSearchParams();
    const s = o.sort ?? sort, p = o.period ?? period, k = o.kind ?? kind;
    if (s !== 'votes') q.set('sort', s);
    if (p !== 'month') q.set('period', p);
    if (k) q.set('kind', k);
    return q.size ? `/rankings/tools?${q}` : '/rankings/tools';
  };
  const viewer = await sessionProfile({ headers: await headers() });
  const b = await board({ category: 'tool', period, sort, viewerId: viewer?._id });
  const rows = b.rows.filter((r) => !kind || (kind === 'oss' ? r.open : r.license === kind || r.toolKind?.toLowerCase() === kind));
  const byVotes = [...b.rows].sort((x, y) => y.votes - x.votes)[0];
  const byUsage = [...b.rows].sort((x, y) => y.share - x.share)[0];
  const topOpen = b.rows.filter((r) => r.open).sort((x, y) => y.votes - x.votes || y.share - x.share)[0];
  const leaders = [
    byVotes?.votes ? { k: 'Most votes', r: byVotes, v: `${byVotes.votes.toLocaleString('en-US')} votes` } : null,
    byUsage?.share ? { k: 'Most reported tokens', r: byUsage, v: `${pct(byUsage.share)} of tokens` } : null,
    topOpen ? { k: 'Top open source', r: topOpen, v: topOpen.share ? `${pct(topOpen.share)} of tokens` : `${topOpen.votes} votes` } : null,
  ].filter((x) => x !== null);

  return (
    <div className="page" style={{ maxWidth: 1168, gap: 28 }}>
      <RankingsTop tab="tools" period={period} periodHref={(p) => href({ period: p })} />
      {leaders.length > 0 && (
        <section className="grid g3">
          {leaders.map(({ k, r, v }) => (
            <Link key={k} href={`/rankings/${r.id}`} className="card col" style={{ padding: 20, gap: 10, textDecoration: 'none', color: 'var(--ink)' }}>
              <span className="cap" style={{ fontSize: 13 }}>{k}</span>
              <span style={{ fontSize: 18, fontWeight: 600 }}>{r.name}</span>
              <span className="mono cap">{v}</span>
            </Link>
          ))}
        </section>
      )}
      <section className="col" aria-labelledby="tools-h" style={{ gap: 16 }}>
        <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'space-between', gap: '12px 24px' }}>
          <div className="col" style={{ gap: 4 }}>
            <h2 id="tools-h" style={{ fontSize: 18, lineHeight: '26px', fontWeight: 600 }}>Best coding tool</h2>
            <span className="muted" style={{ fontSize: 14 }}>The agent or CLI builders reach for first. One vote per account per month.</span>
          </div>
          <div className="row" style={{ flexWrap: 'wrap', gap: 12 }}>
            <span className="label" style={{ color: 'var(--ink-muted)' }}>Rank by</span>
            <SegLinks label="Rank by" items={(['votes', 'usage'] as const).map((s) => ({ key: s, label: s === 'votes' ? 'Votes' : 'Usage', href: href({ sort: s }), on: s === sort }))} />
            <AddLink kind="tool" />
          </div>
        </div>
        <nav aria-label="Kind of tool" className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
          {KINDS.map(([k, label]) => <Link key={k} className={`chip${k === kind ? ' on' : ''}`} aria-current={k === kind ? 'page' : undefined} href={href({ kind: k })} scroll={false}>{label}</Link>)}
        </nav>
        {b.totalVotes === 0 && (
          <div className="card row" style={{ padding: '14px 18px', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12, background: 'var(--accent-soft)', borderColor: '#C7D2FE' }}>
            <span style={{ fontSize: 14 }}>No votes {period === 'month' ? 'this month' : 'yet'}. Until there are, tools are ordered by how much reported usage runs through them.</span>
            <Link className="btn btn-primary btn-sm" href="/rankings/vote#tool">Cast the first vote</Link>
          </div>
        )}
        <BoardTable board={{ ...b, rows }} category="tool" showPrice={false} showTopModel
          footnote="Usage share is each tool's part of reported tokens in the period, from the open-source companion. Cursor counts only accounts that verified with Cursor. OpenRouter runs inside other tools, so its tokens are counted under the tool that sent them." />
      </section>
      <div className="card row" style={{ padding: '22px 24px', flexWrap: 'wrap', justifyContent: 'space-between', gap: '12px 24px' }}>
        <div className="col" style={{ gap: 4, maxWidth: 640 }}>
          <span style={{ fontSize: 16, fontWeight: 600 }}>Missing a tool?</span>
          <span className="muted" style={{ fontSize: 14, lineHeight: '21px' }}>Add it and it's on the ballot right away, with your name on it. Usage share appears once the companion can read its logs.</span>
        </div>
        <AddLink kind="tool" />
      </div>
    </div>
  );
}
