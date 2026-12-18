'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { compact, fmt, PROVIDER_NAME, VERIFIERS, type Filters, type Period, type Provider, type Row, type Verifier } from '@/lib/data';
import { modelName } from '@/lib/rankings';
import { fmtCountRange, fmtLitresRange, mlPerMillion, waterRange } from '@/lib/usage-value';
import { CountryOptions } from './Onboarding';
import { PKG, useMe } from './Shell';
import { ProfessionIcon } from './ui';

type Pending = Omit<Row, 'rank'> & { status: 'new' | 'review' };
type Board = { rows: Row[]; pending: Pending[]; total: number; label: string; sample: boolean; models: string[]; probationDays: number; waterMin: number };
type Metric = 'tokens' | 'water';

/** The row's most-used model under the current filters, by its display name; the raw id on hover. */
/** Profession icon before the name; a same-width gap when none, so names line up. */
const Who = ({ profession }: { profession: string }) => (
  <span style={{ display: 'inline-flex', width: 16, marginRight: 8, verticalAlign: '-3px', color: 'var(--ink-muted)' }}><ProfessionIcon profession={profession} /></span>
);
const ModelCell = ({ model }: { model: string }) => (
  <td style={{ fontSize: 13, whiteSpace: 'nowrap' }} title={model || undefined}>{model ? modelName(model) : <span className="muted">—</span>}</td>
);

export function VerifiedBadge({ verified }: { verified: Verifier[] }) {
  if (!verified.length) return null;
  const names = verified.map((v) => VERIFIERS[v]).join(', ');
  return (
    <span className="badge b-connected" title={`Verified ${names} account`} aria-label={`Verified ${names} account`} style={{ marginLeft: 8, padding: '2px 6px' }}>
      <svg width="12" height="12" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3 3 7-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
      Verified
    </span>
  );
}

/** How much of a row's usage was live-tracked (synced as it happened) or provider-verified, versus backfilled history. */
export function LiveBadge({ pct }: { pct: number }) {
  const label = pct >= 80 ? `${pct}% live` : pct > 0 ? `${pct}% live` : 'Self-reported';
  const cls = pct >= 80 ? 'b-connected' : pct > 0 ? 'b-neutral' : 'b-partial';
  const title = pct > 0
    ? `${pct}% of these tokens were synced as they happened (or verified by the provider); the rest is history uploaded later`
    : 'All of this usage was uploaded after the fact, so it is self-reported history';
  return <span className={`badge ${cls}`} title={title}>{label}</span>;
}

type Trust = 'all' | 'verified' | 'live';

export function Leaderboard() {
  const { me } = useMe();
  const showConnect = !!me && !me.hasUsage;
  const [f, setF] = useState<Filters>({ period: 'month', country: '', provider: '', model: '' });
  const [trust, setTrust] = useState<Trust>('all');
  // The board lives in the URL (?board=water) so a shared link opens the same view.
  const [metric, setMetricState] = useState<Metric | null>(null);
  useEffect(() => { setMetricState(new URLSearchParams(location.search).get('board') === 'water' ? 'water' : 'tokens'); }, []);
  const setMetric = (m: Metric) => {
    setMetricState(m); setData(null);
    const u = new URL(location.href);
    if (m === 'water') u.searchParams.set('board', 'water'); else u.searchParams.delete('board');
    history.replaceState(null, '', u);
  };
  const water = metric === 'water';
  const [data, setData] = useState<Board | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!metric) return;
    const q = new URLSearchParams({ period: f.period, country: f.country, provider: f.provider, model: f.model, trust: trust === 'all' ? '' : trust, board: metric === 'water' ? 'water' : '' });
    api<Board>('/leaderboard?' + q).then((d) => { setData(d); setError(''); }).catch((e) => setError(e.message));
  }, [f, trust, metric]);

  const rows = data?.rows ?? [];
  return (
    <div className="page">
      <div className="row wrap-sm" style={{ alignItems: 'flex-end', justifyContent: 'space-between', gap: 24 }}>
        <div className="col" style={{ gap: 6 }}>
          <h1 className="title">{water ? 'Water leaderboard' : 'Leaderboard'}</h1>
          <p className="muted" style={{ fontSize: 15 }}>{!data ? ' ' : water
            ? `${rows.length} developers · ranked by estimated water per million tokens, lowest first · ${data.label}`
            : `${rows.length} developers · ${compact(data.total)} reported tokens · ${data.label}`}</p>
        </div>
        <div className="col" style={{ gap: 8, alignItems: 'flex-end' }}>
          <div className="seg" role="group" aria-label="Rank by" style={{ minWidth: 220 }}>
            {([['tokens', 'Tokens'], ['water', 'Water']] as const).map(([m, l]) => (
              <button key={m} type="button" aria-pressed={metric === m} onClick={() => setMetric(m)}>{l}</button>
            ))}
          </div>
          <span className="badge b-neutral">Locally reported · UTC</span>
        </div>
      </div>

      {water && (
        <p className="muted" style={{ margin: 0, fontSize: 14, lineHeight: '22px', maxWidth: 760 }}>
          Lean usage ranks higher: reusing context from the prompt cache takes far less compute than fresh input or output, so the same work needs less water.
          Water figures are ranges across three published methods, which disagree by about 170×, not measurements. The order doesn&apos;t depend on which method is right. <Link href="/water">How we estimate</Link>
        </p>
      )}

      {showConnect && (
        <div className="cta-dashed wrap-sm" style={{ padding: '16px 24px' }}>
          <div>
            <div style={{ fontSize: 16, fontWeight: 600 }}>You&apos;re not on the leaderboard yet.</div>
            <div className="muted" style={{ fontSize: 14 }}>Run <code className="mono" style={{ color: 'var(--ink)' }}>npx {PKG} login</code> in your terminal and approve it here. About two minutes, token counts only.</div>
          </div>
          <Link className="btn btn-primary" href="/connect">Connect my machine</Link>
        </div>
      )}

      <div className="card" style={{ overflow: 'hidden' }}>
        <div role="group" aria-label="Leaderboard filters" className="grid g5" style={{ gap: 12, padding: '20px 24px', borderBottom: '1px solid var(--border)' }}>
          <label className="field"><span className="field-label">Time period</span>
            <select className="select" value={f.period} onChange={(e) => setF({ ...f, period: e.target.value as Period })}>
              <option value="month">This month</option><option value="week">Last 7 days</option><option value="day">Today</option><option value="all">All time</option>
            </select>
          </label>
          <label className="field"><span className="field-label">Country</span>
            <select className={`select ${f.country ? 'set' : ''}`} value={f.country} onChange={(e) => setF({ ...f, country: e.target.value })}>
              <option value="">All countries</option><CountryOptions />
            </select>
          </label>
          <label className="field"><span className="field-label">Provider</span>
            <select className={`select ${f.provider ? 'set' : ''}`} value={f.provider} onChange={(e) => setF({ ...f, provider: e.target.value as '' | Provider, model: '' })}>
              <option value="">All providers</option>
              {Object.entries(PROVIDER_NAME).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <label className="field"><span className="field-label">Model</span>
            <select className={`select ${f.model ? 'set' : ''}`} value={f.model} onChange={(e) => setF({ ...f, model: e.target.value })}>
              <option value="">All models</option>
              {data?.models.map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          </label>
          <label className="field"><span className="field-label">Trust</span>
            <select className={`select ${trust !== 'all' ? 'set' : ''}`} value={trust} onChange={(e) => setTrust(e.target.value as Trust)}>
              <option value="all">Everyone</option>
              <option value="verified">Verified accounts</option>
              <option value="live">Live-tracked usage only</option>
            </select>
          </label>
        </div>
        <div className="scroll-x">
          <table className="tbl">
            <thead><tr><th scope="col" style={{ width: 56 }}>Rank</th><th scope="col">Developer</th><th scope="col">Country</th>
              {water && <><th scope="col" className="num">mL per 1M tokens, est.</th><th scope="col" className="num">Water, est.</th></>}
              <th scope="col" className="num">Tokens</th><th scope="col">Top model</th><th scope="col">Trust</th><th scope="col">Source</th><th scope="col">Last sync</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.rank + r.name} className={r.isMe ? 'me' : ''}>
                  <td style={{ fontFamily: 'var(--mono)', color: 'var(--ink-muted)' }}>{r.rank}</td>
                  <td style={{ fontWeight: 500 }}>
                    <Who profession={r.profession} />{r.handle ? <Link className="link-quiet" href={`/u/${r.handle}`}>{r.name}</Link> : r.name}
                    {r.isMe && <span style={{ fontWeight: 400, color: 'var(--accent-hover)' }}> (you)</span>}
                    <VerifiedBadge verified={r.verified} />
                    {r.isSample && <span className="cap"> · sample</span>}
                  </td>
                  <td className="muted" style={{ fontSize: 13 }}>{r.countryName}</td>
                  {water && <>
                    <td className="num">{fmtCountRange(...(['cooling', 'lifecycle'] as const).map((s) => mlPerMillion(r.oe, r.tokens, s)) as [number, number])}</td>
                    <td className="num">{fmtLitresRange(waterRange(r.oe))}</td>
                  </>}
                  <td className="num" title={`${fmt(r.tokens)} tokens`}>{compact(r.tokens)}</td>
                  <ModelCell model={r.model} />
                  <td><LiveBadge pct={r.livePct} /></td>
                  <td><span className="badge b-neutral">{r.source}</span></td>
                  <td className="muted" style={{ fontSize: 13 }}>{r.sync}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!data && !error && <div aria-busy="true" aria-label="Loading leaderboard" style={{ height: 240, background: 'var(--bg-subtle)' }} />}
        {data && rows.length === 0 && <div style={{ padding: 40, textAlign: 'center', color: 'var(--ink-muted)', fontSize: 15 }}>
          {water ? `Nobody with at least ${compact(data.waterMin)} reported tokens matches these filters yet.` : 'No reported usage matches these filters yet.'}
        </div>}
        {!water && !!data?.pending.length && (
          <div style={{ borderTop: '1px solid var(--border)' }}>
            <div className="cap" style={{ padding: '12px 24px 4px' }}>
              Not ranked yet: new accounts join after {data.probationDays} days of syncing (or right away once verified); flagged accounts wait for review.
            </div>
            <table className="tbl"><tbody>
              {data.pending.map((r) => (
                <tr key={r.name + r.status} className={r.isMe ? 'me' : ''}>
                  <td style={{ width: 56 }}><span className={`badge ${r.status === 'review' ? 'b-partial' : 'b-neutral'}`}>{r.status === 'review' ? 'Review' : 'New'}</span></td>
                  <td style={{ fontWeight: 500 }}><Who profession={r.profession} />{r.handle ? <Link className="link-quiet" href={`/u/${r.handle}`}>{r.name}</Link> : r.name}{r.isMe && <span style={{ fontWeight: 400, color: 'var(--accent-hover)' }}> (you)</span>}</td>
                  <td className="muted" style={{ fontSize: 13 }}>{r.countryName}</td>
                  <td className="num" title={`${fmt(r.tokens)} tokens`}>{compact(r.tokens)}</td>
                  <ModelCell model={r.model} />
                  <td><LiveBadge pct={r.livePct} /></td>
                  <td><span className="badge b-neutral">{r.source}</span></td>
                  <td className="muted" style={{ fontSize: 13 }}>{r.sync}</td>
                </tr>
              ))}
            </tbody></table>
          </div>
        )}
        {error && <div role="alert" style={{ padding: 24, color: 'var(--danger)' }}>{error}</div>}
        <div className="cap" style={{ padding: '12px 24px', borderTop: '1px solid var(--border)' }}>
          Locally reported by each developer’s collector · {data?.label}, UTC{water && data ? ` · water board needs ${compact(data.waterMin)}+ tokens in the period` : ''}{data?.sample ? ' · rows marked “sample” are demo data' : ''}
        </div>
      </div>
    </div>
  );
}
