'use client';
import { useEffect, useRef, useState } from 'react';
import { Icon } from './ui';

const TARGETS: [string, (u: string, t: string) => string][] = [
  ['Post on X', (u, t) => `https://twitter.com/intent/tweet?text=${t}&url=${u}`],
  ['Share on LinkedIn', (u) => `https://www.linkedin.com/sharing/share-offsite/?url=${u}`],
  ['Share on Facebook', (u) => `https://www.facebook.com/sharer/sharer.php?u=${u}`],
  ['Post on Reddit', (u, t) => `https://www.reddit.com/submit?url=${u}&title=${t}`],
  ['Send on WhatsApp', (u, t) => `https://wa.me/?text=${t}%20${u}`],
];

/** A Share button with a menu of social networks, copy link, and the system share sheet where there is one. */
export function ShareButton({ path, text, small }: { path: string; text: string; small?: boolean }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', close); };
  }, [open]);

  // Only rendered once opened, so reading location here can't cause a hydration mismatch.
  const url = open ? location.origin + path : '';
  const copy = async () => {
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => { setCopied(false); setOpen(false); }, 1200); } catch { /* blocked */ }
  };
  const more = async () => { try { await navigator.share({ title: text, url }); } catch { /* dismissed */ } setOpen(false); };

  return (
    <div ref={box} style={{ position: 'relative' }}>
      <button type="button" className={`btn btn-secondary${small ? ' btn-sm' : ''}`} onClick={() => setOpen(!open)} aria-expanded={open} aria-haspopup="menu">
        <Icon name="share" />Share
      </button>
      {open && (
        <div role="menu" className="card menu" style={{ top: small ? 42 : 52, width: 220 }}>
          {TARGETS.map(([label, href]) => (
            <a key={label} role="menuitem" className="menuitem" target="_blank" rel="noopener noreferrer" href={href(encodeURIComponent(url), encodeURIComponent(text))} onClick={() => setOpen(false)}>{label}</a>
          ))}
          <div className="divider" style={{ margin: '4px 0' }} />
          <button type="button" role="menuitem" className="menuitem" onClick={copy}>{copied ? <><Icon name="check" />Link copied</> : 'Copy link'}</button>
          {typeof navigator.share === 'function' && <button type="button" role="menuitem" className="menuitem" onClick={more}>More options…</button>}
        </div>
      )}
    </div>
  );
}
