'use client';
import { useEffect, useRef, useState } from 'react';
import { FRAMES, PALETTE, handleOf, sharePath, snapshot, type SnapOpts, type SnapStats, type Seg } from '@/lib/data';
import type { Stats, User } from '@/lib/api';
import { fmtLitresRange, outputEquivalent, summarize, usd, waterRange } from '@/lib/usage-value';
import { Logo } from './Shell';

function snapStats(stats: Stats, period: 'month' | 'all'): SnapStats {
  const p = stats[period];
  const since = p.firstDate ? new Date(p.firstDate + 'T00:00:00Z').toLocaleString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' }) : '';
  return {
    total: p.total, rankGlobal: p.rankGlobal, rankCountry: p.rankCountry, models: p.models,
    active: period === 'month' ? `${p.activeDays} of ${stats.daily.length} days` : `${p.activeDays} days since ${since}`,
    periodArg: period === 'month' ? stats.daily[0].date.slice(0, 7) : 'all',
    ...(() => {
      // List prices only: a share card compares like with like, whatever rates someone set for themselves.
      const v = summarize(p.usage);
      return { value: v.usd > 0 ? usd(v.usd) : undefined, water: p.usage.length ? fmtLitresRange(waterRange(outputEquivalent(v.tokens))) : undefined };
    })(),
  };
}

const GROUPS: [string, keyof SnapOpts, [string, string][]][] = [
  ['Style', 'style', [['terminal', 'Terminal'], ['json', 'JSON']]],
  ['Theme', 'theme', [['dark', 'Dark'], ['light', 'Light']]],
  ['Frame', 'frame', [['indigo', 'Indigo'], ['teal', 'Teal'], ['plain', 'Plain']]],
  ['Size', 'size', [['landscape', 'X · LinkedIn'], ['square', 'Square']]],
  ['Period', 'period', [['month', 'This month'], ['all', 'All time']]],
];

const geom = (land: boolean) => land
  ? { w: 600, h: 315, pad: 20, fs: 12, lh: 17, outW: 1200 }
  : { w: 460, h: 460, pad: 24, fs: 13, lh: 20, outW: 1080 };

/** Draws the same card as the preview onto a canvas at export resolution. */
async function renderPng(o: SnapOpts, lines: Seg[][], title: string, url: string): Promise<Blob> {
  await document.fonts.ready;
  const g = geom(o.size === 'landscape');
  const P = PALETTE[o.theme], F = FRAMES[o.frame];
  const k = g.outW / g.w;
  const c = document.createElement('canvas');
  c.width = g.outW; c.height = Math.round(g.h * k);
  const x = c.getContext('2d')!;
  x.scale(k, k);
  const rr = (X: number, Y: number, W: number, H: number, r: number, fill: string) => { x.beginPath(); x.roundRect(X, Y, W, H, r); x.fillStyle = fill; x.fill(); };

  rr(0, 0, g.w, g.h, 10, F.frame);
  const foot = 18, wx = g.pad, wy = g.pad, ww = g.w - 2 * g.pad, wh = g.h - 2 * g.pad - 14 - foot;
  x.save(); x.shadowColor = 'rgba(17,24,39,.28)'; x.shadowBlur = 24; x.shadowOffsetY = 8; rr(wx, wy, ww, wh, 10, P.bg); x.restore();
  x.save(); x.beginPath(); x.roundRect(wx, wy, ww, wh, 10); x.clip();
  x.fillStyle = P.rule; x.fillRect(wx, wy + 31, ww, 1);
  for (let i = 0; i < 3; i++) { x.beginPath(); x.arc(wx + 19 + i * 16, wy + 16, 5, 0, Math.PI * 2); x.fillStyle = P.dots; x.fill(); }
  x.textBaseline = 'middle'; x.textAlign = 'center'; x.fillStyle = P.muted; x.font = '400 12px "IBM Plex Mono", monospace';
  x.fillText(title, wx + ww / 2, wy + 16);
  x.textAlign = 'left'; x.font = `400 ${g.fs}px "IBM Plex Mono", monospace`;
  lines.forEach((segs, i) => {
    let cx = wx + 20;
    const cy = wy + 32 + 16 + i * g.lh + g.lh / 2;
    for (const s of segs) { x.fillStyle = s.c; x.fillText(s.t, cx, cy); cx += x.measureText(s.t).width; }
  });
  x.restore();

  const fy = g.h - g.pad - foot / 2;
  x.fillStyle = F.foot;
  [[3, 18, 1], [7, 14, 0.75], [11, 10, 0.5]].forEach(([dx, w, a], i) => { x.globalAlpha = a; x.beginPath(); x.roundRect(g.pad + dx * 0.75, fy - 7 + i * 4.5, w * 0.75, 3, 1.5); x.fill(); });
  x.globalAlpha = 1; x.font = '500 13px "IBM Plex Sans", sans-serif'; x.fillText('Agent Usage', g.pad + 26, fy);
  x.textAlign = 'right'; x.font = '400 13px "IBM Plex Mono", monospace'; x.fillText(url, g.w - g.pad, fy);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('toBlob failed'))), 'image/png'));
}

export function ShareDialog({ user, stats, preset, onClose }: { user: User; stats: Stats; preset?: Partial<SnapOpts>; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [o, setO] = useState<SnapOpts>({ style: 'terminal', theme: 'dark', frame: 'indigo', size: 'landscape', period: 'month', rank: true, models: true, country: true, value: false, water: false, ...preset });
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => { ref.current?.showModal(); }, []);

  const name = user.displayName || 'You';
  const handle = handleOf(name);
  // Links open the person's Usage tab when it's public; otherwise the leaderboard, so the link never dead-ends.
  const path = sharePath(user.handle, user.isPublic);
  const shareUrl = location.host + (user.handle && user.isPublic ? `/u/${user.handle}` : '/leaderboard');
  const fullUrl = location.origin + path;
  const { lines, postText, title } = snapshot(o, name, user.country ?? '', snapStats(stats, o.period));
  const g = geom(o.size === 'landscape');
  const P = PALETTE[o.theme], F = FRAMES[o.frame];
  const set = (p: Partial<SnapOpts>) => { setO({ ...o, ...p }); setToast(null); };

  const download = async () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(await renderPng(o, lines, title, shareUrl));
    a.download = `agentusage-${handle}.png`;
    a.click();
    URL.revokeObjectURL(a.href);
    setToast(`Saved agentusage-${handle}.png · ${o.size === 'landscape' ? '1200×630' : '1080×1080'}`);
  };
  const copyImage = async () => {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': renderPng(o, lines, title, shareUrl) })]);
      setToast('Image copied — paste it into your post.');
    } catch { setToast('Your browser blocked image copy — use Download PNG instead.'); }
  };
  const copyLink = () => { navigator.clipboard?.writeText(fullUrl).catch(() => {}); setToast('Link copied: ' + shareUrl); };

  return (
    <dialog ref={ref} className="dialog" aria-labelledby="share-title" onClose={onClose} style={{ padding: 0, border: 0 }}>
      <div className="row" style={{ gap: 16, padding: '20px 24px', borderBottom: '1px solid var(--border)' }}>
        <div className="col grow" style={{ gap: 2 }}>
          <h2 id="share-title" style={{ fontSize: 20, lineHeight: '28px', fontWeight: 600 }}>Share a usage snapshot</h2>
          <span className="muted" style={{ fontSize: 14 }}>A code-style card of your public totals, ready for X, LinkedIn or anywhere you post.</span>
        </div>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => ref.current?.close()} aria-label="Close" style={{ color: 'var(--ink-muted)' }}>
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M4.5 4.5l9 9M13.5 4.5l-9 9" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg>
        </button>
      </div>

      <div className="row share-body" style={{ alignItems: 'stretch', minHeight: 0 }}>
        <div className="grow scroll-x" style={{ background: 'var(--bg-subtle)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '40px 32px', minHeight: 560 }}>
          <div aria-label="Snapshot preview" className="col" style={{ width: g.w, height: g.h, flexShrink: 0, padding: g.pad, background: F.frame, gap: 14, borderRadius: 10, boxShadow: '0 1px 3px rgba(17,24,39,.12)' }}>
            <div className="col grow" style={{ minHeight: 0, background: P.bg, borderRadius: 10, boxShadow: '0 8px 24px rgba(17,24,39,.28)', overflow: 'hidden' }}>
              <div className="row" style={{ height: 32, flexShrink: 0, gap: 6, padding: '0 14px', borderBottom: `1px solid ${P.rule}` }}>
                {[0, 1, 2].map((i) => <span key={i} style={{ width: 10, height: 10, borderRadius: 999, background: P.dots }} />)}
                <span className="grow" style={{ textAlign: 'center', font: '400 12px/16px var(--mono)', color: P.muted, marginRight: 42 }}>{title}</span>
              </div>
              <div style={{ padding: '16px 20px', font: `400 ${g.fs}px/${g.lh}px var(--mono)`, whiteSpace: 'pre', overflow: 'hidden' }}>
                {lines.map((segs, i) => <div key={i} style={{ minHeight: g.lh }}>{segs.map((s, j) => <span key={j} style={{ color: s.c }}>{s.t}</span>)}</div>)}
              </div>
            </div>
            <div className="row" style={{ justifyContent: 'space-between', font: '500 13px/18px var(--sans)', color: F.foot }}>
              <span className="row" style={{ gap: 8 }}><Logo size={18} mono />Agent Usage</span>
              <span style={{ fontFamily: 'var(--mono)', fontWeight: 400 }}>{shareUrl}</span>
            </div>
          </div>
        </div>

        <div className="col share-side" style={{ width: 320, flexShrink: 0, padding: 24, gap: 18, borderLeft: '1px solid var(--border)', overflowY: 'auto' }}>
          {GROUPS.map(([label, key, items]) => (
            <div key={key} role="group" aria-label={label} className="col" style={{ gap: 6 }}>
              <span className="field-label">{label}</span>
              <div className="seg">
                {items.map(([v, l]) => <button key={v} type="button" aria-pressed={o[key] === v} onClick={() => set({ [key]: v })}>{l}</button>)}
              </div>
            </div>
          ))}
          <div className="col" style={{ gap: 8 }}>
            <span className="field-label">Include</span>
            {([['rank', 'Rank'], ['models', 'Model breakdown'], ['country', 'Country'], ['value', 'API value (list prices)'], ['water', 'Water estimate']] as const).map(([k, l]) => (
              <label key={k} className="row" style={{ gap: 10, fontSize: 14, cursor: 'pointer' }}>
                <input type="checkbox" className="check" checked={!!o[k]} onChange={() => set({ [k]: !o[k] })} />{l}
              </label>
            ))}
          </div>
          <p className="cap" style={{ padding: 12, background: 'var(--bg-page)', border: '1px solid var(--border)', borderRadius: 10, lineHeight: '18px' }}>
            Only aggregate totals appear here. Prompts, code and repository names were never uploaded, so they can't end up in a snapshot. Numbers are locally reported.
          </p>
        </div>
      </div>

      <div className="row" style={{ gap: 10, padding: '16px 24px', borderTop: '1px solid var(--border)', flexWrap: 'wrap' }}>
        <button type="button" className="btn btn-primary btn-sm" onClick={download}>
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2.5V10M5 7l3 3 3-3M3 12.5h10" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
          Download PNG
        </button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={copyImage}>Copy image</button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={copyLink}>Copy link</button>
        <a className="btn btn-secondary btn-sm" target="_blank" rel="noopener" href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(postText)}&url=${encodeURIComponent(fullUrl)}`}>Post on X</a>
        <a className="btn btn-secondary btn-sm" target="_blank" rel="noopener" href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(fullUrl)}`}>Share on LinkedIn</a>
        <div className="grow" />
        {toast && <span role="status" style={{ fontSize: 13, fontWeight: 500, color: 'var(--connected)' }}>{toast}</span>}
        {!user.isPublic && <span style={{ fontSize: 13, color: 'var(--partial)' }}>Your usage is private, so the link opens the leaderboard instead of your profile.</span>}
      </div>
    </dialog>
  );
}
