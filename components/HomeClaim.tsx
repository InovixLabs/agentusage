'use client';
// The "claim your name" box with a live availability check. Used by the home hero and onboarding step 1.
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { handleProblem, normalizeHandle } from '@/lib/community';
import { useMe } from './Shell';
import { Icon } from './ui';

export type HandleCheck = { handle: string; available: boolean; problem: string | null; suggestions: string[] };

/** Debounced GET /api/handles/:h. `check` is null while empty or waiting; rule problems are caught without a request. */
export function useHandleCheck(h: string) {
  const [check, setCheck] = useState<HandleCheck | null>(null);
  const local = h ? handleProblem(h) : null;
  useEffect(() => {
    setCheck(null);
    if (!h || local) return;
    let live = true;
    const t = setTimeout(() => {
      api<HandleCheck>(`/handles/${encodeURIComponent(h)}`)
        .then((r) => { if (live) setCheck(r); })
        .catch((e) => { if (live) setCheck({ handle: h, available: false, problem: `Couldn't check that name: ${(e as Error).message}`, suggestions: [] }); });
    }, 300);
    return () => { live = false; clearTimeout(t); };
  }, [h, local]);
  const result = local ? { handle: h, available: false, problem: local, suggestions: [] } : check?.handle === h ? check : null;
  return { result, checking: !!h && !local && !result };
}

/** Lowercase, no spaces: what people type becomes a valid-looking handle as they go. */
export const cleanHandle = (v: string) => normalizeHandle(v).replace(/\s+/g, '');

export function HandleBox({ id, value, onChange, describedBy, size = 17 }: { id: string; value: string; onChange: (h: string) => void; describedBy: string; size?: number }) {
  return (
    <div className="claim" style={{ flex: '1 1 260px', minWidth: 0, minHeight: 52, display: 'flex', alignItems: 'center', padding: '0 14px', border: '1px solid var(--border-control)', borderRadius: 10, background: '#fff' }}>
      <style href="claim-box" precedence="default">{'.claim:focus-within{outline:2px solid var(--accent);outline-offset:2px}'}</style>
      <input id={id} className="mono" value={value} onChange={(e) => onChange(cleanHandle(e.target.value))} placeholder="yourname"
        autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={40} aria-describedby={describedBy}
        style={{ flex: '1 1 auto', minWidth: 0, border: 0, outline: 'none', background: 'transparent', fontSize: size, color: 'var(--ink)', padding: '12px 0' }} />
      <span className="mono" aria-hidden="true" style={{ fontSize: 15, color: 'var(--ink-muted)' }}>.agentusage.app</span>
    </div>
  );
}

const warn = { color: 'var(--partial)', fontWeight: 500 } as const;

/** Home hero: type a name, see if it's free, then sign in (or go straight to onboarding) with it. */
export function HomeClaim() {
  const { me } = useMe();
  const [h, setH] = useState('');
  const { result, checking } = useHandleCheck(h);
  const ok = !!result?.available;
  const start = ok ? `/onboarding?handle=${h}` : '/onboarding';
  const href = me ? start : `/signin?next=${encodeURIComponent(start)}`;

  return (
    <div className="col" style={{ gap: 8, marginTop: 8, maxWidth: 540 }}>
      <label htmlFor="claim" className="label">Claim your name</label>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'stretch' }}>
        <HandleBox id="claim" value={h} onChange={setH} describedBy="claim-status" size={16} />
        <Link className="btn btn-primary" href={href} style={{ minHeight: 52, padding: '0 22px', fontSize: 15 }}>Create your portfolio</Link>
      </div>
      <div id="claim-status" aria-live="polite" style={{ minHeight: 20, fontSize: 13, lineHeight: '20px' }}>
        {!h && <span className="muted">Free. One link for your projects, writing and agent activity.</span>}
        {checking && <span className="muted">Checking…</span>}
        {ok && (
          <span className="row" style={{ display: 'inline-flex', gap: 6, color: 'var(--connected)', fontWeight: 500 }}>
            <Icon name="check" />
            <span><span className="mono">{h}</span> is available. {me ? 'Continue to claim it.' : 'Sign in to claim it.'}</span>
          </span>
        )}
        {result?.problem && <span style={warn}>{result.problem}</span>}
        {result && !result.available && !result.problem && (
          <span className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            <span style={warn}>Taken. {result.suggestions.length ? 'Try' : 'Try another.'}</span>
            {result.suggestions.map((s) => (
              <button key={s} type="button" className="chip mono" onClick={() => setH(s)}>{s}</button>
            ))}
          </span>
        )}
      </div>
    </div>
  );
}
