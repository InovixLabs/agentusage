'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useMe } from './Shell';

/** Where `agentusage login` sends people to approve a new device. */
export function CliApprove() {
  const { me } = useMe();
  const router = useRouter();
  const code = (useSearchParams().get('code') ?? '').toUpperCase();
  const here = `/cli?code=${encodeURIComponent(code)}`;
  const [device, setDevice] = useState<{ deviceName: string; version: string } | null>(null);
  const [result, setResult] = useState<'approved' | 'denied' | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (me === null) router.replace(`/signin?next=${encodeURIComponent(here)}`);
    else if (me?.needsOnboarding) router.replace(`/onboarding?next=${encodeURIComponent(here)}`);
    else if (me && code) api<{ deviceName: string; version: string }>(`/cli/lookup?code=${encodeURIComponent(code)}`).then(setDevice).catch((e) => setError(e.message));
  }, [me, code, here, router]);

  const decide = async (approve: boolean) => {
    setBusy(true); setError('');
    try { await api('/cli/approve', 'POST', { userCode: code, approve }); setResult(approve ? 'approved' : 'denied'); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <div style={{ padding: '72px 16px', display: 'flex', justifyContent: 'center' }}>
      <div className="card col" style={{ width: 480, maxWidth: '100%', padding: 32, gap: 20 }}>
        <h1 className="title">Connect a device</h1>
        {!code && <p className="muted">Open this page from the link that <code style={{ fontFamily: 'var(--mono)' }}>agentusage login</code> prints.</p>}
        {result === 'approved' && (
          <div role="status" style={{ padding: '12px 16px', background: 'var(--connected-soft)', color: 'var(--connected)', borderRadius: 10, fontWeight: 500 }}>
            Device connected. Return to your terminal: it's syncing now.
          </div>
        )}
        {result === 'denied' && <p role="status" className="muted">Request denied. Nothing was connected.</p>}
        {device && !result && (
          <>
            <p style={{ fontSize: 15, lineHeight: '24px' }}>
              <strong style={{ fontWeight: 600 }}>{device.deviceName}</strong> (agentusage {device.version}) wants to upload token counts to {me?.user.displayName}'s profile.
              Only approve if you just ran <code style={{ fontFamily: 'var(--mono)' }}>agentusage login</code> and your terminal shows this code:
            </p>
            <div style={{ font: '500 28px/36px var(--mono)', letterSpacing: '0.12em', textAlign: 'center', padding: 16, background: 'var(--accent-soft)', color: 'var(--accent-hover)', borderRadius: 10 }}>{code}</div>
            <div className="row" style={{ gap: 12, justifyContent: 'flex-end' }}>
              <button type="button" className="btn btn-secondary" onClick={() => decide(false)} disabled={busy}>Deny</button>
              <button type="button" className="btn btn-primary" onClick={() => decide(true)} disabled={busy}>Approve</button>
            </div>
          </>
        )}
        {error && <p role="alert" style={{ color: 'var(--danger)', fontSize: 14 }}>{error}</p>}
      </div>
    </div>
  );
}
