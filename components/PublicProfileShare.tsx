'use client';
import { useState } from 'react';
import { Icon } from './ui';

/** Share the profile: the system share sheet where there is one, otherwise copy the link. */
export function ShareButton({ title }: { title: string }) {
  const [msg, setMsg] = useState('');
  const share = async () => {
    const url = location.origin + location.pathname;
    if (navigator.share) {
      try { await navigator.share({ title, url }); } catch { /* dismissed */ }
      return;
    }
    try { await navigator.clipboard.writeText(url); setMsg('Link copied'); } catch { setMsg("Couldn't copy the link"); }
    setTimeout(() => setMsg(''), 2500);
  };
  return (
    <button type="button" className="btn btn-secondary" onClick={share}>
      <Icon name={msg === 'Link copied' ? 'check' : 'share'} />
      <span role="status">{msg || 'Share'}</span>
    </button>
  );
}
