'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { Stats } from '@/lib/api';
import { compact, fmt, PROVIDER_NAME, type Provider } from '@/lib/data';
import {
  EQUIVALENTS, fmtCountRange, fmtLitresRange, fmtRate, outputEquivalent, PRICES_CHECKED, priceKey, summarize, usd, waterRange,
  type CustomRates, type RateKey, type Summary,
} from '@/lib/usage-value';
import { PKG } from './Shell';

const STORE = 'agentusage.rates.v1';

/** Light to dark in order of price per token, so the darkest segment is always the priciest kind. */
export const KINDS: { k: RateKey; label: string; color: string; note: string }[] = [
  { k: 'cacheRead', label: 'Cache read', color: 'var(--viz-1)', note: 'Context reused from the cache, at about a tenth of the input price.' },
  { k: 'input', label: 'Input', color: 'var(--viz-2)', note: 'Fresh prompt text at the full input price.' },
  { k: 'cacheWrite', label: 'Cache write', color: 'var(--viz-3)', note: 'Context stored for reuse: 1.25× input on Claude.' },
  { k: 'output', label: 'Output', color: 'var(--viz-4)', note: 'Replies and reasoning, the priciest token.' },
];
const pct = (a: number, b: number) => (b > 0 ? (a / b) * 100 : 0);
const pctText = (x: number) => (x > 0 && x < 1 ? '<1%' : `${Math.round(x)}%`);

/** The person's own per-model rates, kept in this browser only. */
function useCustomRates() {
  const [rates, setRates] = useState<CustomRates>({});
  useEffect(() => { try { setRates(JSON.parse(localStorage.getItem(STORE) ?? '{}')); } catch { /* unreadable: start clean */ } }, []);
  const save = (next: CustomRates) => { setRates(next); try { localStorage.setItem(STORE, JSON.stringify(next)); } catch { /* private mode */ } };
  return { rates, save };
}

/** Two stacked bars, tokens and cost, sharing one legend: the gap between them is the story. */
export function MixBars({ s }: { s: Summary }) {
  const tokTotal = KINDS.reduce((a, x) => a + s.tokens[x.k], 0);
  const bars: [string, (k: RateKey) => number, number][] = [['Tokens', (k) => s.tokens[k], tokTotal], ['Cost', (k) => s.cost[k], s.usd]];
  return (
    <div className="col" style={{ gap: 12 }}>
      {bars.map(([name, val, total]) => (
        <div key={name} style={{ display: 'grid', gridTemplateColumns: '56px minmax(0, 1fr)', alignItems: 'center', gap: 12 }}>
          <span className="field-label">{name}</span>
          <div className="stack" role="img" aria-label={`${name}: ${KINDS.map((x) => `${x.label} ${pctText(pct(val(x.k), total))}`).join(', ')}`}>
            {total > 0 && KINDS.filter((x) => val(x.k) > 0).map((x) => (
              <span key={x.k} title={`${x.label}: ${name === 'Cost' ? usd(val(x.k)) : compact(val(x.k))} (${pctText(pct(val(x.k), total))})`}
                style={{ width: `${pct(val(x.k), total)}%`, background: x.color }} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function UsageValue({ stats }: { stats: Stats }) {
  const [period, setPeriod] = useState<'month' | 'all'>('month');
  const [editing, setEditing] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const { rates, save } = useCustomRates();
  const rows = stats[period].usage;
  const s = summarize(rows, rates);
  const water = waterRange(outputEquivalent(s.tokens));
  const tokTotal = KINDS.reduce((a, x) => a + s.tokens[x.k], 0);

  const setRate = (key: string, k: RateKey, raw: string) => {
    setDrafts({ ...drafts, [`${key}|${k}`]: raw });
    const v = parseFloat(raw.replace(/[$,\s]/g, ''));
    const own = { ...rates[key] };
    if (raw.trim() === '') delete own[k];
    else if (Number.isFinite(v) && v >= 0 && v < 1e4) own[k] = v;
    else return; // keep typing; the last valid number stays in use
    const next = { ...rates, [key]: own };
    if (!Object.keys(own).length) delete next[key];
    save(next);
  };
  const reset = () => { save({}); setDrafts({}); };

  return (
    <section className="col" aria-labelledby="value-h" style={{ gap: 16 }}>
      <div className="row wrap-sm" style={{ gap: 12, justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div className="col" style={{ gap: 4 }}>
          <h2 id="value-h" style={{ fontSize: 20, lineHeight: '28px', fontWeight: 600 }}>What your tokens are worth</h2>
          <span className="muted" style={{ fontSize: 14 }}>What this usage would cost at API prices, what caching saved, and the water behind it.</span>
        </div>
        <div className="seg" role="group" aria-label="Period" style={{ minWidth: 220 }}>
          {([['month', stats.monthLabel.split(' ')[0]], ['all', 'All time']] as const).map(([p, l]) => (
            <button key={p} type="button" aria-pressed={period === p} onClick={() => setPeriod(p)}>{l}</button>
          ))}
        </div>
      </div>

      {!rows.length ? (
        <div className="cta-dashed wrap-sm" style={{ padding: 20 }}>
          <span style={{ fontSize: 14 }}>No reported usage in {stats.monthLabel} yet. Your next sync fills this in.</span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setPeriod('all')}>Show all time</button>
        </div>
      ) : (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(220px, 100%), 1fr))', gap: 16 }}>
            <div className="card col" style={{ padding: 20, gap: 6 }}>
              <div className="row" style={{ justifyContent: 'space-between', gap: 8 }}>
                <span className="field-label">API value</span>
                <span className="row" style={{ gap: 6 }}>
                  {s.anyCustom && <span className="badge b-accent">Your rates</span>}
                  {(s.unsplit > 0 || s.unpriced.length > 0) && <span className="badge b-partial">Estimate</span>}
                </span>
              </div>
              <span style={{ font: '500 30px/36px var(--mono)' }}>{usd(s.usd)}</span>
              <span className="cap">{s.anyCustom ? 'At your rates' : 'At list prices'}{s.unpriced.length ? `, without ${s.unpriced.length} unpriced model${s.unpriced.length > 1 ? 's' : ''}` : ''}</span>
            </div>
            <div className="card col" style={{ padding: 20, gap: 6 }}>
              <span className="field-label">Saved by caching</span>
              <span style={{ font: '500 30px/36px var(--mono)' }}>{usd(s.saved)}</span>
              <span className="cap">{pctText(pct(s.tokens.cacheRead, tokTotal))} of your tokens were cache reads, billed far below input</span>
            </div>
            <Link href="/water" className="card col" style={{ padding: 20, gap: 6, textDecoration: 'none', color: 'var(--ink)' }}>
              <span className="row" style={{ justifyContent: 'space-between', gap: 8 }}>
                <span className="field-label">Water, estimated</span>
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" aria-hidden="true" style={{ color: 'var(--ink-muted)' }}><path d="M8 1.75c2.6 3.1 4.25 5.5 4.25 7.6a4.25 4.25 0 0 1-8.5 0c0-2.1 1.65-4.5 4.25-7.6Z" /></svg>
              </span>
              <span style={{ font: '500 30px/36px var(--mono)' }}>{fmtLitresRange(water)}</span>
              <span className="cap">{fmtCountRange(water.lo / EQUIVALENTS[0].per, water.hi / EQUIVALENTS[0].per)} showers, depending on what&apos;s counted. <span style={{ color: 'var(--accent)', textDecoration: 'underline', textUnderlineOffset: 2 }}>How we estimate</span></span>
            </Link>
          </div>

          <div className="card col" style={{ padding: 24, gap: 18 }}>
            <div className="row wrap-sm" style={{ justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
              <span className="h-card">Where tokens and cost go</span>
              {s.usd > 0 && <span className="cap">Cache reads are {pctText(pct(s.tokens.cacheRead, tokTotal))} of your tokens and {pctText(pct(s.cost.cacheRead, s.usd))} of the cost</span>}
            </div>
            <MixBars s={s} />
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(200px, 100%), 1fr))', gap: '14px 24px', paddingTop: 16, borderTop: '1px solid var(--border)' }}>
              {KINDS.map((x) => (
                <div key={x.k} className="col" style={{ gap: 4 }}>
                  <span className="row" style={{ gap: 8, fontSize: 14, fontWeight: 500 }}><span className="sw" style={{ background: x.color }} />{x.label}</span>
                  <span className="num" style={{ textAlign: 'left', fontSize: 14 }} title={`${fmt(s.tokens[x.k])} tokens`}>{compact(s.tokens[x.k])} <span className="muted" style={{ fontWeight: 400 }}>tokens, {pctText(pct(s.tokens[x.k], tokTotal))}</span></span>
                  <span className="num" style={{ textAlign: 'left', fontSize: 14 }}>{usd(s.cost[x.k])} <span className="muted" style={{ fontWeight: 400 }}>of cost, {pctText(pct(s.cost[x.k], s.usd))}</span></span>
                  <span className="cap">{x.note}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="card col">
            <div className="row wrap-sm" style={{ padding: '20px 24px', gap: 12, justifyContent: 'space-between' }}>
              <div className="col" style={{ gap: 4 }}>
                <span className="h-card">By model</span>
                <span className="cap">Rates in US$ per 1M tokens. Empty fields use the list price.</span>
              </div>
              <div className="row" style={{ gap: 8 }}>
                {editing && s.anyCustom && <button type="button" className="btn btn-plain btn-sm" onClick={reset}>Reset to list prices</button>}
                <button type="button" className={`btn btn-sm ${editing ? 'btn-primary' : 'btn-secondary'}`} aria-expanded={editing} onClick={() => setEditing(!editing)}>
                  {editing ? 'Done' : 'Edit rates'}
                </button>
              </div>
            </div>
            {editing && (
              <p style={{ margin: '0 24px 16px', padding: '12px 14px', borderRadius: 10, background: 'var(--bg-subtle)', fontSize: 14, lineHeight: '20px', color: 'var(--ink-muted)' }}>
                Prices change, and you may pay a different rate. Your rates stay in this browser and change only what you see here; your public profile and share cards use list prices so everyone compares the same way.
              </p>
            )}
            <div className="scroll-x">
              <table className="tbl">
                <thead>
                  <tr>
                    <th scope="col">Model</th>
                    {KINDS.map((x) => <th key={x.k} scope="col" className="num">{x.label}</th>)}
                    <th scope="col" className="num">API value</th>
                  </tr>
                </thead>
                <tbody>
                  {s.rows.map(({ u, usd: v, rates: r, listed, custom }) => {
                    const key = priceKey(u.model);
                    const tok: Record<RateKey, number> = { cacheRead: u.cached, input: u.input, cacheWrite: u.cacheWrite, output: u.output };
                    return (
                      <tr key={`${u.provider}|${u.model}`}>
                        <td style={{ minWidth: 180 }}>
                          <div className="col" style={{ gap: 2 }}>
                            <span className="mono" style={{ fontSize: 13, overflowWrap: 'anywhere' }}>{u.model}</span>
                            <span className="cap">{PROVIDER_NAME[u.provider as Provider] ?? u.provider}{custom ? ', your rates' : listed ? '' : ', no list price yet'}</span>
                          </div>
                        </td>
                        {KINDS.map((x) => (
                          <td key={x.k} className="num" style={{ verticalAlign: 'top' }}>
                            <span title={`${fmt(tok[x.k])} tokens`}>{tok[x.k] ? compact(tok[x.k]) : '—'}</span>
                            {editing ? (
                              <label className="col" style={{ gap: 2, marginTop: 6, alignItems: 'flex-end' }}>
                                <span className="sr-only">{x.label} rate for {u.model}</span>
                                <input className={`input rate${rates[key]?.[x.k] !== undefined ? ' own' : ''}`} inputMode="decimal"
                                  value={drafts[`${key}|${x.k}`] ?? (rates[key]?.[x.k] !== undefined ? String(rates[key]![x.k]) : '')}
                                  placeholder={r[x.k] !== undefined && rates[key]?.[x.k] === undefined ? fmtRate(r[x.k]).slice(1) : '0.00'}
                                  onChange={(e) => setRate(key, x.k, e.target.value)} />
                              </label>
                            ) : (
                              <span className="cap" style={{ display: 'block', fontFamily: 'var(--mono)' }}>{tok[x.k] ? `${fmtRate(r[x.k])} / 1M` : ''}</span>
                            )}
                          </td>
                        ))}
                        <td className="num" style={{ verticalAlign: 'top' }}>
                          {v === null
                            ? <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(true)}>Add a rate</button>
                            : usd(v)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr>
                    <td style={{ fontWeight: 600, borderBottom: 0 }}>Total</td>
                    {KINDS.map((x) => <td key={x.k} className="num" style={{ borderBottom: 0 }}>{compact(s.tokens[x.k])}</td>)}
                    <td className="num" style={{ fontWeight: 600, borderBottom: 0 }}>{usd(s.usd)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {s.unsplit > 0 && (
            <div className="row" style={{ gap: 12, alignItems: 'flex-start', padding: '14px 16px', border: '1px dashed var(--border-control)', borderRadius: 14, background: 'var(--bg-card)' }}>
              <span className="badge b-partial" style={{ flex: 'none' }}>Estimate</span>
              <span style={{ fontSize: 14, lineHeight: '22px' }}>
                {compact(s.unsplit)} input tokens came from a companion older than 0.7, which counts cache writes as input. They’re priced at the input rate, so the API value may read a little low.
                {' '}Update with <code className="code-inline">npx {PKG}@latest autosync on</code> and the next sync splits them, as long as the logs are still on your machine.
              </span>
            </div>
          )}
          <p className="cap" style={{ fontSize: 13, lineHeight: '20px' }}>
            API value is what this usage would cost at each provider&apos;s published per-token prices. It isn&apos;t your bill: subscriptions, free tiers and discounts aren&apos;t included.
            Claude list prices checked {PRICES_CHECKED}; cache writes at the 5-minute rate.
          </p>
        </>
      )}
    </section>
  );
}

/** Placeholder in the shape of the section while stats load. */
export function UsageValueSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading API value" className="col" style={{ gap: 16 }}>
      <div className="skeleton" style={{ height: 28, width: 280 }} />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(220px, 100%), 1fr))', gap: 16 }}>
        {[0, 1, 2].map((i) => <div key={i} className="skeleton" style={{ height: 112 }} />)}
      </div>
      <div className="skeleton" style={{ height: 220 }} />
    </div>
  );
}
