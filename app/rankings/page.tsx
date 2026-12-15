import type { Metadata } from 'next';
import { headers } from 'next/headers';
import Link from 'next/link';
import { AddLink, BoardTable, RankingsTop, RulesCards, SegLinks, TrendChart } from '@/components/Rankings';
import { sessionProfile } from '@/lib/http';
import { board, modelTrend } from '@/lib/rankings-api';
import { CATEGORIES, MODEL_CATEGORIES, type Category } from '@/lib/rankings';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Rankings · Agent Usage',
  description: 'The coding models builders vote for, next to what they actually run: best paid, best open source and best value, from reported tokens.',
  alternates: { canonical: '/rankings' },
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const category = (MODEL_CATEGORIES as string[]).includes(one(sp.category)) ? one(sp.category) as Category : 'paid';
  const sort = one(sp.sort) === 'usage' ? 'usage' : 'votes';
  const period = one(sp.period) === 'all' ? 'all' : 'month';
  const href = (o: { category?: string; sort?: string; period?: string }) => {
    const q = new URLSearchParams();
    const c = o.category ?? category, s = o.sort ?? sort, p = o.period ?? period;
    if (c !== 'paid') q.set('category', c);
    if (s !== 'votes') q.set('sort', s);
    if (p !== 'month') q.set('period', p);
    return q.size ? `/rankings?${q}` : '/rankings';
  };
  const viewer = await sessionProfile({ headers: await headers() });
  const [b, trend] = await Promise.all([board({ category, period, sort, viewerId: viewer?._id }), modelTrend()]);
  const c = CATEGORIES[category];

  return (
    <div className="page" style={{ maxWidth: 1168, gap: 28 }}>
      <RankingsTop tab="models" period={period} periodHref={(p) => href({ period: p })} />
      <TrendChart trend={trend} />
      <section className="col" aria-labelledby="board-h" style={{ gap: 16 }}>
        <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'space-between', gap: '12px 24px' }}>
          <div className="col" style={{ gap: 4 }}>
            <h2 id="board-h" style={{ fontSize: 18, lineHeight: '26px', fontWeight: 600 }}>{c.title}</h2>
            <span className="muted" style={{ fontSize: 14 }}>{c.desc}</span>
          </div>
          <div className="row" style={{ flexWrap: 'wrap', gap: 12 }}>
            <span className="label" style={{ color: 'var(--ink-muted)' }}>Rank by</span>
            <SegLinks label="Rank by" items={(['votes', 'usage'] as const).map((s) => ({ key: s, label: s === 'votes' ? 'Votes' : 'Usage', href: href({ sort: s }), on: s === sort }))} />
            <AddLink kind="model" />
          </div>
        </div>
        <SegLinks label="Category" items={MODEL_CATEGORIES.map((k) => ({ key: k, label: CATEGORIES[k].label, href: href({ category: k }), on: k === category }))} />
        {b.totalVotes === 0 && (
          <div className="card row" style={{ padding: '14px 18px', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12, background: 'var(--accent-soft)', borderColor: '#C7D2FE' }}>
            <span style={{ fontSize: 14 }}>No votes in {c.label} {period === 'month' ? 'this month' : 'yet'}. Until there are, this list is ordered by what builders actually run.</span>
            <Link className="btn btn-primary btn-sm" href={`/rankings/vote#${category}`}>Cast the first vote</Link>
          </div>
        )}
        <BoardTable board={b} category={category} showPrice={category === 'value' || b.rows.some((r) => r.price)} showTopModel={false}
          footnote={`${period === 'month' ? `Votes for ${b.label}` : 'All-time votes'}. Usage share is each model's part of all reported tokens in the same period, from the open-source companion. Prices, where shown, are list prices added with the entry.`} />
      </section>
      <RulesCards />
    </div>
  );
}
