'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api, type Stats } from '@/lib/api';
import { compact } from '@/lib/data';
import {
  EQUIVALENTS, fmtCountRange, fmtLitres, fmtLitresRange, litres, outputEquivalent, summarize, WATER_SCOPES, WATER_WEIGHTS, waterRange,
  type RateKey,
} from '@/lib/usage-value';
import { ShareDialog } from './ShareDialog';
import { useMe } from './Shell';
import { KINDS } from './UsageValue';

const h2 = { margin: 0, fontSize: 18, lineHeight: '26px', fontWeight: 600 } as const;
const lede = { margin: 0, fontSize: 15, lineHeight: '24px', color: 'var(--ink-muted)', maxWidth: 680 } as const;

/** Where each method lands for this person, on a log scale so a 170× spread fits one line. */
function RangeLine({ t }: { t: Record<RateKey, number> }) {
  const vals = WATER_SCOPES.map((s) => ({ ...s, l: litres(t, s.id) }));
  const lo = Math.log10(vals[0].l / 3), hi = Math.log10(vals[2].l * 3);
  return (
    <div className="col" style={{ gap: 10 }}>
      <span className="field-label">The three published methods, on a log scale</span>
      <div style={{ position: 'relative', height: 28 }} aria-hidden="true">
        <div style={{ position: 'absolute', left: 0, right: 0, top: 12, height: 4, borderRadius: 999, background: 'var(--border)' }} />
        <div style={{ position: 'absolute', top: 12, height: 4, borderRadius: 999, background: 'var(--accent)',
          left: `${((Math.log10(vals[0].l) - lo) / (hi - lo)) * 100}%`, right: `${100 - ((Math.log10(vals[2].l) - lo) / (hi - lo)) * 100}%` }} />
        {vals.map((v) => <span key={v.id} style={{
          position: 'absolute', left: `${((Math.log10(v.l) - lo) / (hi - lo)) * 100}%`, top: 6, width: 16, height: 16,
          transform: 'translateX(-50%)', borderRadius: 999, background: 'var(--accent)', boxShadow: '0 0 0 2px var(--bg-card)',
        }} />)}
      </div>
      <ul className="row wrap-sm" style={{ justifyContent: 'space-between', gap: 8, margin: 0, padding: 0, listStyle: 'none' }}>
        {vals.map((v) => (
          <li key={v.id} className="mono" style={{ fontSize: 13, color: 'var(--ink-muted)' }}>
            {v.label}: {fmtLitres(v.l)}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function WaterView() {
  const { me } = useMe();
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState('');
  const [period, setPeriod] = useState<'month' | 'all'>('month');
  const [sharing, setSharing] = useState(false);
  useEffect(() => { if (me?.hasUsage) api<Stats>('/me/stats').then(setStats).catch((e) => setError(e.message)); }, [me?.hasUsage]);

  const s = stats ? summarize(stats[period].usage) : null;
  const t = s?.tokens;
  const r = t ? waterRange(outputEquivalent(t)) : { lo: 0, hi: 0 };
  const total = t ? KINDS.reduce((a, x) => a + t[x.k], 0) : 0;

  return (
    <>
      <div className="col" style={{ gap: 8 }}>
        <h1 className="title">Water used by coding agents, estimated</h1>
        <p style={lede}>Data centres use water to cool their chips, and power plants use it to make electricity. No provider publishes water per token, so this is an estimate from public studies, always shown with its range.</p>
      </div>

      {me === undefined || (me?.hasUsage && !stats && !error) ? (
        <div aria-busy="true" aria-label="Loading your usage" className="skeleton" style={{ height: 360 }} />
      ) : error ? (
        <p role="alert" className="err">{error}</p>
      ) : !t || !total ? (
        <div className="cta-dashed wrap-sm" style={{ padding: 24 }}>
          <div className="col" style={{ gap: 4 }}>
            <span style={{ fontSize: 18, fontWeight: 600 }}>{me ? 'Connect a tool to see your estimate' : 'Sign in to see your estimate'}</span>
            <span className="muted" style={{ fontSize: 14, lineHeight: '22px' }}>For scale: a million output tokens is somewhere between {fmtLitresRange(waterRange(1e6))}, depending on what&apos;s counted.</span>
          </div>
          <Link className="btn btn-primary" href={me ? '/connect' : '/signin?next=/water'}>{me ? 'Connect the CLI' : 'Sign in'}</Link>
        </div>
      ) : (
        <section className="card col" aria-labelledby="mine-h" style={{ padding: 28, gap: 24 }}>
          <div className="row wrap-sm" style={{ justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 }}>
            <div className="col" style={{ gap: 6 }}>
              <h2 id="mine-h" className="field-label" style={{ margin: 0 }}>{period === 'month' ? stats!.monthLabel : 'All time'}, from {compact(total)} reported tokens</h2>
              <span style={{ font: '500 56px/64px var(--mono)', letterSpacing: '-0.02em' }}>{fmtLitresRange(r)}</span>
              <span className="muted" style={{ fontSize: 15, lineHeight: '24px', maxWidth: 560 }}>
                The low end counts only cooling at the data centre; the high end adds power plants, making the hardware and training. We don&apos;t pick one: nobody publishes enough to know.
              </span>
            </div>
            <div className="col" style={{ gap: 8, alignItems: 'flex-end' }}>
              <span className="badge b-partial">Estimate, not measured</span>
              <div className="seg" role="group" aria-label="Period">
                {([['month', 'This month'], ['all', 'All time']] as const).map(([p, label]) => (
                  <button key={p} type="button" aria-pressed={period === p} onClick={() => setPeriod(p)}>{label}</button>
                ))}
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(180px, 100%), 1fr))', gap: 12 }}>
            {EQUIVALENTS.map((e) => (
              <div key={e.what} className="col" style={{ gap: 2, padding: '14px 16px', border: '1px solid var(--border)', borderRadius: 10 }}>
                <span style={{ font: '500 22px/28px var(--mono)' }}>{fmtCountRange(r.lo / e.per, r.hi / e.per)}</span>
                <span style={{ fontSize: 14 }}>{e.what}</span>
                <span className="cap">{e.unit}</span>
              </div>
            ))}
          </div>

          <RangeLine t={t} />

          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-primary" onClick={() => setSharing(true)}>
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 10V2.5M5 5.5l3-3 3 3M3 9.5v3a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1v-3" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
              Share my water card
            </button>
            <Link className="btn btn-secondary" href="/dashboard/usage">See API value and cache</Link>
          </div>
        </section>
      )}

      <section id="method" className="card col" aria-labelledby="method-h">
        <div className="col" style={{ padding: '24px 24px 16px', gap: 6 }}>
          <h2 id="method-h" style={h2}>How we estimate</h2>
          <p style={lede}>First, not every token takes the same compute. Each kind is weighted by its price relative to output, because providers price roughly by compute. A cache read counts as a hundredth of an output token.</p>
        </div>
        <div className="scroll-x">
          <table className="tbl">
            <thead><tr><th scope="col">Token kind</th>{t && <th scope="col" className="num">Your tokens</th>}<th scope="col" className="num">Weight</th>{t && <th scope="col" className="num">Output-equivalent</th>}</tr></thead>
            <tbody>
              {KINDS.map((x) => (
                <tr key={x.k}>
                  <td><span className="row" style={{ gap: 8 }}><span className="sw" style={{ background: x.color }} />{x.label}</span></td>
                  {t && <td className="num">{compact(t[x.k])}</td>}
                  <td className="num">× {WATER_WEIGHTS[x.k]}</td>
                  {t && <td className="num">{compact(t[x.k] * WATER_WEIGHTS[x.k])}</td>}
                </tr>
              ))}
              {t && <tr><td style={{ fontWeight: 600, borderBottom: 0 }}>Total</td><td style={{ borderBottom: 0 }} /><td style={{ borderBottom: 0 }} /><td className="num" style={{ fontWeight: 600, borderBottom: 0 }}>{compact(outputEquivalent(t))}</td></tr>}
            </tbody>
          </table>
        </div>
        <p style={{ ...lede, padding: '20px 24px 12px' }}>Then multiply by millilitres per thousand output-equivalent tokens. Each study counts a different scope, which is why the range is so wide.</p>
        <div className="scroll-x">
          <table className="tbl">
            <thead><tr><th scope="col">What&apos;s counted</th><th scope="col" className="num">mL per 1K tokens</th><th scope="col">Based on</th>{t && <th scope="col" className="num">Yours</th>}</tr></thead>
            <tbody>
              {WATER_SCOPES.map((x) => (
                <tr key={x.id}>
                  <td style={{ fontWeight: 500, minWidth: 180 }}>{x.label}</td>
                  <td className="num">{x.mlPer1k}</td>
                  <td style={{ minWidth: 260 }}><span style={{ fontSize: 14 }}>{x.source}</span><br /><span className="cap">{x.derive}</span></td>
                  {t && <td className="num">{fmtLitres(litres(t, x.id))}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="col" style={{ padding: '20px 24px 24px', gap: 10 }}>
          <h3 style={{ margin: 0, fontSize: 15, lineHeight: '22px', fontWeight: 600 }}>What this can&apos;t tell you</h3>
          <ul style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 6, fontSize: 14, lineHeight: '20px', color: 'var(--ink-muted)' }}>
            <li>Where your requests ran. Climate, season and cooling design change water use tenfold or more.</li>
            <li>Each model&apos;s real efficiency. One figure applies to every model.</li>
            <li>Compute per token kind. The weights come from price ratios, a proxy: no provider publishes how much compute a cached token takes.</li>
            <li>Training, except in the full-lifecycle figure, which includes a share of it.</li>
          </ul>
          <span className="cap">Method v1, November 2026. A change to these figures gets a dated note here.</span>
        </div>
      </section>

      <section className="card col" aria-labelledby="src-h" style={{ padding: 24, gap: 12 }}>
        <h2 id="src-h" style={h2}>Sources</h2>
        <ol style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 8, fontSize: 14, lineHeight: '20px' }}>
          <li><a href="https://arxiv.org/abs/2508.15734">Google, Measuring the environmental impact of delivering AI at Google scale (2025)</a>: 0.26 mL per median Gemini text prompt, data-centre cooling only.</li>
          <li><a href="https://arxiv.org/abs/2304.03271">Li et al., Making AI less &ldquo;thirsty&rdquo; (2023)</a>: 16.9 mL per GPT-3 response, 2.2 mL on site and 14.7 mL at power plants.</li>
          <li>Mistral AI, lifecycle analysis of Mistral Large 2 (July 2025): 45 mL per 400-token response, including power, hardware and training.</li>
        </ol>
      </section>

      {sharing && stats && me && <ShareDialog user={me.user} stats={stats} preset={{ water: true, value: true, models: false, rank: false, period }} onClose={() => setSharing(false)} />}
    </>
  );
}
