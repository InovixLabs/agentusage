// Server-rendered parts of Rankings (design: Agent Usage Rankings canvas): header and tabs, the board table, the usage chart.
import Link from 'next/link';
import { compact } from '@/lib/data';
import type { Board, RankRow } from '@/lib/rankings-api';
import type { Category } from '@/lib/rankings';
import { VoteButton } from './RankingsClient';
import { Icon } from './ui';

/** Series colours: distinct in lightness as well as hue, last one neutral for "everything else". */
export const SERIES = ['#4F46E5', '#0F766E', '#B45309', '#0369A1', '#7C3AED', '#94A3B8'];

export const pct = (share: number) => (share >= 0.0995 ? `${(share * 100).toFixed(1)}%` : share > 0 ? `${(share * 100).toFixed(share >= 0.001 ? 1 : 2)}%` : '—');

export function RankingsTop({ tab, period, periodHref }: { tab: 'models' | 'tools'; period: 'month' | 'all'; periodHref: (p: 'month' | 'all') => string }) {
  return (
    <>
      <div className="row" style={{ flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16 }}>
        <div className="col" style={{ gap: 8, maxWidth: 720 }}>
          <h1 className="title">Rankings</h1>
          <p className="muted" style={{ fontSize: 15, lineHeight: '24px' }}>Which models and coding tools builders pick, and which they actually run. Votes come from people. Usage comes from reported tokens. Neither one is a benchmark.</p>
        </div>
        <nav className="seg" aria-label="Period" style={{ display: 'inline-flex' }}>
          {(['month', 'all'] as const).map((p) => (
            <Link key={p} href={periodHref(p)} aria-current={p === period ? 'page' : undefined}
              style={{ minHeight: 36, padding: '0 14px', borderRadius: 8, display: 'inline-flex', alignItems: 'center', fontSize: 13, fontWeight: 500, textDecoration: 'none', color: p === period ? 'var(--ink)' : 'var(--ink-muted)', background: p === period ? '#fff' : 'transparent', boxShadow: p === period ? '0 1px 2px rgba(17,24,39,.08)' : undefined }}>
              {p === 'month' ? 'This month' : 'All time'}
            </Link>
          ))}
        </nav>
      </div>
      <nav aria-label="Rankings" className="row" style={{ gap: 28, borderBottom: '1px solid var(--border)' }}>
        {([['models', '/rankings', 'Models'], ['tools', '/rankings/tools', 'Coding tools'], ['builders', '/leaderboard', 'Builders']] as const).map(([k, href, label]) => (
          <Link key={k} href={href} aria-current={k === tab ? 'page' : undefined}
            style={{ minHeight: 44, display: 'inline-flex', alignItems: 'center', padding: '0 4px', marginBottom: -1, fontSize: 15, fontWeight: 500, textDecoration: 'none', color: k === tab ? 'var(--ink)' : 'var(--ink-muted)', borderBottom: `2px solid ${k === tab ? 'var(--accent)' : 'transparent'}` }}>
            {label}
          </Link>
        ))}
      </nav>
    </>
  );
}

/** Pill links styled like the segmented control, for server-rendered switches (category, sort). */
export function SegLinks({ label, items }: { label: string; items: { key: string; label: string; href: string; on: boolean }[] }) {
  return (
    <nav aria-label={label} className="seg" style={{ display: 'inline-flex', flexWrap: 'wrap', alignSelf: 'flex-start' }}>
      {items.map((it) => (
        <Link key={it.key} href={it.href} aria-current={it.on ? 'page' : undefined} scroll={false}
          style={{ minHeight: 36, padding: '0 14px', borderRadius: 8, display: 'inline-flex', alignItems: 'center', fontSize: 13, fontWeight: 500, textDecoration: 'none', color: it.on ? 'var(--ink)' : 'var(--ink-muted)', background: it.on ? '#fff' : 'transparent', boxShadow: it.on ? '0 1px 2px rgba(17,24,39,.08)' : undefined }}>
          {it.label}
        </Link>
      ))}
    </nav>
  );
}

function Mark({ row }: { row: RankRow }) {
  const letters = row.kind === 'tool' ? row.name.replace(/[^A-Za-z0-9 ]/g, '').split(/\s+/).map((w) => w[0]).join('').slice(0, 2) : row.maker[0];
  return (
    <span aria-hidden="true" style={{ flex: '0 0 auto', width: 36, height: 36, borderRadius: 10, background: row.open ? 'var(--connected-soft)' : 'var(--accent-soft)', color: row.open ? 'var(--connected)' : 'var(--accent-hover)', fontSize: 13, fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      {letters.toUpperCase()}
    </span>
  );
}

export function BoardTable({ board, category, showPrice, showTopModel, footnote }: { board: Board; category: Category; showPrice: boolean; showTopModel: boolean; footnote: string }) {
  const max = Math.max(...board.rows.map((r) => r.share), 0) || 1;
  return (
    <div className="card" style={{ overflow: 'hidden' }}>
      <div className="scroll-x">
        <table className="tbl" style={{ minWidth: 820 }}>
          <thead>
            <tr>
              <th scope="col" style={{ width: 56 }}>#</th>
              <th scope="col">{category === 'tool' ? 'Tool' : 'Model'}</th>
              <th scope="col" className="num">Votes</th>
              <th scope="col" style={{ width: 210 }}>Usage share</th>
              {showPrice && <th scope="col" className="num">Price per 1M (in / out)</th>}
              {showTopModel && <th scope="col">Most run model</th>}
              <th scope="col" className="num">Builders</th>
            </tr>
          </thead>
          <tbody>
            {board.rows.map((r, i) => (
              <tr key={r.id} className={r.voted ? 'me' : undefined}>
                <td className="mono" style={{ fontWeight: 500, color: 'var(--ink-muted)' }}>{i + 1}</td>
                <td>
                  <div className="row" style={{ gap: 12 }}>
                    <Mark row={r} />
                    <div className="col" style={{ gap: 3, minWidth: 0 }}>
                      <span className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
                        <Link href={`/rankings/${r.id}`} className="link-quiet" style={{ fontWeight: 600 }}>{r.name}</Link>
                        {r.isNew && <span className="badge b-accent">New</span>}
                      </span>
                      <span className="row cap" style={{ flexWrap: 'wrap', gap: 6 }}>
                        <span>{r.maker}</span>
                        <span className={`badge ${r.open ? 'b-connected' : 'b-neutral'}`} style={{ padding: '2px 8px' }}>{r.license}</span>
                        {r.kind === 'tool' && r.toolKind && r.open && <span className="badge b-neutral" style={{ padding: '2px 8px' }}>{r.toolKind}</span>}
                        {r.addedBy && <span>Added by <Link href={`/u/${r.addedBy.handle}`}>@{r.addedBy.handle}</Link></span>}
                      </span>
                    </div>
                  </div>
                </td>
                <td className="num"><VoteButton category={category} entryId={r.id} name={r.name} votes={r.votes} voted={r.voted} /></td>
                <td>
                  {r.share > 0 ? (
                    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 56px', alignItems: 'center', gap: 10 }}>
                      <span aria-hidden="true" style={{ height: 8, borderRadius: 999, background: 'var(--bg-subtle)', overflow: 'hidden' }}>
                        <span style={{ display: 'block', height: '100%', width: `${Math.max(2, Math.round((r.share / max) * 100))}%`, borderRadius: 999, background: 'var(--connected)' }} />
                      </span>
                      <span className="mono" style={{ textAlign: 'right', fontWeight: 500 }}>{pct(r.share)}</span>
                    </div>
                  ) : <span className="cap" style={{ fontSize: 13 }}>{r.kind === 'tool' && r.toolKind === 'Router' ? 'Counted under the tool that called it' : 'No reported usage yet'}</span>}
                </td>
                {showPrice && <td className="num" style={{ color: r.price ? 'var(--ink)' : 'var(--ink-faint)' }}>{r.price ?? '—'}</td>}
                {showTopModel && <td className="muted">{r.topModel ?? '—'}</td>}
                <td className="num">{r.builders ? r.builders.toLocaleString('en-US') : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="row" style={{ padding: '14px 16px', flexWrap: 'wrap', justifyContent: 'space-between', gap: '8px 16px' }}>
        <span className="cap" style={{ maxWidth: 760 }}>{footnote}</span>
        <Link href={`/rankings/vote#${category}`} style={{ fontSize: 13, fontWeight: 500 }}>Vote in every category</Link>
      </div>
    </div>
  );
}

export type Trend = { series: { id: string; name: string }[]; weeks: { label: string; total: number; height: number; parts: number[] }[]; lastWeekTotal: number };

export function TrendChart({ trend }: { trend: Trend }) {
  const last = trend.weeks[trend.weeks.length - 1];
  const summary = trend.series.map((s, i) => `${s.name} ${pct(last.parts[i])}`).join(', ');
  return (
    <section className="card col" aria-labelledby="chart-h" style={{ padding: 24, gap: 18 }}>
      <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', gap: '8px 16px' }}>
        <div className="col" style={{ gap: 4 }}>
          <h2 id="chart-h" style={{ fontSize: 18, lineHeight: '26px', fontWeight: 600 }}>What builders actually run</h2>
          <span className="cap">Share of reported tokens by model, last 8 weeks · Locally reported · UTC</span>
        </div>
        <span className="mono" style={{ fontSize: 13, color: 'var(--ink-muted)' }} title={`${last.total.toLocaleString('en-US')} tokens`}>{compact(trend.lastWeekTotal)} reported tokens in the latest week</span>
      </div>
      <div role="img" aria-label={`Stacked weekly columns of each model's share of reported tokens. Latest week: ${summary}.`}
        className="row" style={{ alignItems: 'flex-end', gap: 14, height: 220, borderBottom: '1px solid var(--border)' }}>
        {trend.weeks.map((w) => (
          <div key={w.label} title={`${w.label}: ${compact(w.total)} tokens`}
            style={{ flex: '1 1 0', minWidth: 0, height: `${Math.max(w.total ? 4 : 0, Math.round(w.height * 100))}%`, display: 'flex', flexDirection: 'column-reverse', borderRadius: '6px 6px 0 0', overflow: 'hidden' }}>
            {w.parts.map((p, i) => <span key={i} style={{ display: 'block', height: `${p * 100}%`, background: SERIES[i] ?? SERIES[5], borderTop: p ? '1px solid #fff' : 0 }} />)}
          </div>
        ))}
      </div>
      <div className="row" aria-hidden="true" style={{ gap: 14, marginTop: -10 }}>
        {trend.weeks.map((w) => <span key={w.label} className="cap mono" style={{ flex: '1 1 0', textAlign: 'center' }}>{w.label}</span>)}
      </div>
      <ul className="row" style={{ listStyle: 'none', margin: 0, padding: 0, flexWrap: 'wrap', gap: '8px 20px' }}>
        {trend.series.map((s, i) => (
          <li key={s.id} className="row" style={{ gap: 8, fontSize: 13 }}>
            <span aria-hidden="true" style={{ width: 10, height: 10, borderRadius: 3, background: SERIES[i] ?? SERIES[5] }} />
            {s.id === 'other' ? <span>{s.name}</span> : <Link href={`/rankings/${s.id}`} className="link-quiet">{s.name}</Link>}
            <span className="mono muted">{pct(last.parts[i])}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function RulesCards() {
  const cards = [
    ['One vote per category', 'Each account picks one model for Best paid, one for Best open source, one for Best value and one coding tool, every month. Change your pick any time before the month ends.'],
    ['Tokens never add weight', "A vote from someone who runs a model all day counts the same as anyone else's. Voters who also report using it show as \"uses it\" on its page."],
    ['Two different signals', "Votes show what people recommend. Usage share shows what the companion reports people running. When they disagree, that's worth reading about."],
  ];
  return (
    <section className="grid g3">
      {cards.map(([h, p]) => (
        <div key={h} className="card col" style={{ padding: 24, gap: 8 }}>
          <h3 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>{h}</h3>
          <p className="muted" style={{ fontSize: 14, lineHeight: '21px' }}>{p}</p>
        </div>
      ))}
    </section>
  );
}

export function AddLink({ kind }: { kind: 'model' | 'tool' }) {
  return <Link className="btn btn-secondary btn-sm" href={kind === 'tool' ? '/rankings/add?kind=tool' : '/rankings/add'}><Icon name="plus" size={14} />{kind === 'tool' ? 'Add a tool' : 'Add a model'}</Link>;
}
