'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { authClient } from '@/lib/auth-client';
import { useMe } from './Shell';

/** Only same-site paths, so `?next=` can't bounce people to another site. */
export const safeNext = (n: string | null, fallback = '/onboarding') => (n && n.startsWith('/') && !n.startsWith('//') ? n : fallback);
/** New people finish setup first, then continue where they were going. */
const viaOnboarding = (next: string) => (next.startsWith('/onboarding') ? next : `/onboarding?next=${encodeURIComponent(next)}`);

const returnNote = (next: string) =>
  next.startsWith('/community/p/') ? "Sign in to join the discussion. You'll come straight back to the post."
    : next.startsWith('/write') ? 'Sign in to write a post.' : null;

export function SignIn({ google, dev }: { google: boolean; dev: boolean }) {
  const router = useRouter();
  const next = safeNext(useSearchParams().get('next'));
  const { refresh } = useMe();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const note = returnNote(next);

  const done = async () => {
    const me = await refresh();
    router.push(me?.needsOnboarding ? viaOnboarding(next) : next);
  };

  const withGoogle = async () => {
    setBusy(true);
    const { error } = await authClient.signIn.social({ provider: 'google', callbackURL: next, newUserCallbackURL: viaOnboarding(next) });
    if (error) { setError(error.message ?? 'Google sign-in failed'); setBusy(false); }
  };

  // Local testing only (AUTH_DEV_LOGIN=1): sign in, or create the account on first use.
  const withEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError('');
    let r = await authClient.signIn.email(form);
    if (r.error) r = await authClient.signUp.email({ ...form, name: form.email.split('@')[0] }) as typeof r;
    if (r.error) { setError(r.error.message ?? 'Sign-in failed'); setBusy(false); return; }
    await done();
  };

  return (
    <div style={{ padding: '48px 16px 64px', display: 'flex', justifyContent: 'center' }}>
      <div className="col" style={{ width: 440, maxWidth: '100%', gap: 16 }}>
        <div className="card col" style={{ padding: '36px 32px', gap: 20 }}>
          <div className="col" style={{ gap: 8 }}>
            <h1 className="title" style={{ letterSpacing: '-0.01em' }}>Sign in to Agent Usage</h1>
            <p className="muted" style={{ fontSize: 15, lineHeight: '24px' }}>New here? Signing in creates your account. Your usage joins the leaderboard once you connect a machine; hide it any time.</p>
          </div>
          {note && <div role="note" style={{ padding: '12px 14px', borderRadius: 10, background: 'var(--accent-soft)', fontSize: 14, lineHeight: '21px' }}>{note}</div>}

          {google && <button type="button" className="btn btn-primary" onClick={withGoogle} disabled={busy} style={{ width: '100%', minHeight: 48, fontSize: 15 }}>Continue with Google</button>}
          {!google && !dev && (
            <p role="alert" className="err">Sign-in isn't configured yet. The site owner needs to set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.</p>
          )}
          {dev && (
            <form className="col" style={{ gap: 12, paddingTop: google ? 16 : 0, borderTop: google ? '1px solid var(--border)' : undefined }} onSubmit={withEmail}>
              <span className="cap">Development sign-in (AUTH_DEV_LOGIN=1). Creates the account on first use.</span>
              <label className="field"><span className="field-label">Email</span>
                <input className="input" type="email" required autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </label>
              <label className="field"><span className="field-label">Password</span>
                <input className="input" type="password" required minLength={8} autoComplete="current-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
              </label>
              <button type="submit" className="btn btn-secondary" disabled={busy}>Sign in with email</button>
            </form>
          )}
          {error && <p role="alert" className="err">{error}</p>}

          <div className="col" style={{ gap: 10, paddingTop: 16, borderTop: '1px solid var(--border)' }}>
            <div className="label">What we use from Google</div>
            <p className="muted" style={{ fontSize: 14, lineHeight: '21px' }}>Your name, email and photo, only to identify you. We never ask for a Claude or OpenAI password, cookie or API key.</p>
          </div>
        </div>
        <p className="cap" style={{ textAlign: 'center' }}>By continuing you agree to the <Link href="/terms">Terms</Link> and <Link href="/privacy">Privacy policy</Link>.</p>
      </div>
    </div>
  );
}
