'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api, type MeResponse } from '@/lib/api';
import { authClient } from '@/lib/auth-client';
import { avatarColor, initials } from '@/lib/community';
import { BrandMark } from '@/app/brand-mark';
import { Icon } from './ui';

export const PKG = 'agentusage-cli';
export const REPO = 'https://github.com/TanjinAlam/agentusage';

type MeState = { me: MeResponse | null | undefined; setMe: (m: MeResponse | null) => void; refresh: () => Promise<MeResponse | null> };
const MeContext = createContext<MeState>({ me: undefined, setMe: () => {}, refresh: async () => null });
/** `me` is undefined while loading, null when signed out. */
export const useMe = () => useContext(MeContext);

export function Logo({ size = 24, mono = false }: { size?: number; mono?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3" y="4" width="18" height="4" rx="2" fill={mono ? 'currentColor' : '#4F46E5'} />
      <rect x="7" y="10" width="14" height="4" rx="2" fill={mono ? 'currentColor' : '#111827'} opacity={mono ? 0.75 : 1} />
      <rect x="11" y="16" width="10" height="4" rx="2" fill={mono ? 'currentColor' : '#0F766E'} opacity={mono ? 0.5 : 1} />
    </svg>
  );
}

/** Pages that bring their own full-screen chrome (the writing screen). */
const BARE = [/^\/write(\/|$)/];

export function Shell({ children }: { children: React.ReactNode }) {
  const [me, setMe] = useState<MeResponse | null | undefined>(undefined);
  const path = usePathname();
  const refresh = useCallback(async () => {
    const r = await api<MeResponse | { user: null }>('/me');
    const v = r.user ? (r as MeResponse) : null;
    setMe(v);
    return v;
  }, []);
  // ponytail: re-reads /api/me on every navigation to keep the unread count fresh; poll or push if it gets heavy.
  useEffect(() => { refresh().catch(() => setMe(null)); }, [refresh, path]);
  const bare = BARE.some((re) => re.test(path));

  return (
    <MeContext.Provider value={{ me, setMe, refresh }}>
      {!bare && <Header />}
      <main>{children}</main>
      {!bare && (
        <footer className="footer">
          <span>Agent Usage · Reported usage, real work.</span>
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
          <Link href="/guidelines">Community guidelines</Link>
          <a href={REPO}>Source on GitHub</a>
          <a href={`https://www.npmjs.com/package/${PKG}`}>Companion on npm</a>
        </footer>
      )}
    </MeContext.Provider>
  );
}

const LINKS = [
  { href: '/community', label: 'Community' },
  { href: '/rankings', label: 'Rankings' },
  { href: '/toolkit', label: 'Toolkit' },
  { href: '/leaderboard', label: 'Leaderboard' },
];

function Header() {
  const { me } = useMe();
  const path = usePathname();
  const user = me?.user;

  return (
    <header className="hdr">
      <div className="hdr-in">
        <Link href="/" aria-label="Agent Usage home" className="row" style={{ gap: 10, color: 'var(--ink)', fontSize: 16, fontWeight: 600, textDecoration: 'none' }}>
          <BrandMark size={28} />
          <span>Agent Usage</span>
        </Link>
        <nav aria-label="Main" className="row" style={{ gap: 4, flex: '1 1 auto', flexWrap: 'wrap' }}>
          {LINKS.map((l) => (
            <Link key={l.href} className="navlink" href={l.href} aria-current={path.startsWith(l.href) ? 'page' : undefined}>{l.label}</Link>
          ))}
          <a className="navlink" href={REPO} target="_blank" rel="noopener" style={{ gap: 6 }} aria-label="Agent Usage on GitHub (open source)">
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="currentColor"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" /></svg>
            GitHub
          </a>
        </nav>
        {me === null && (
          <div className="row" style={{ gap: 8 }}>
            <Link className="btn btn-plain" href={`/signin?next=${encodeURIComponent(path === '/' ? '/onboarding' : path)}`}>Sign in</Link>
            <Link className="btn btn-primary" href="/signin?next=/onboarding">Join the leaderboard</Link>
          </div>
        )}
        {user && <MemberActions />}
      </div>
    </header>
  );
}

function MemberActions() {
  const { me, setMe } = useMe();
  const router = useRouter();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const u = me!.user;
  const name = u.displayName || u.email;

  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', close); };
  }, [open]);

  const signOut = async () => { await authClient.signOut(); setMe(null); router.push('/'); };
  const unread = me!.unread;

  return (
    <div ref={box} className="row" style={{ position: 'relative', gap: 6 }}>
      {u.handle && <Link className="btn btn-secondary btn-sm" href="/write"><Icon name="pencil" />Write</Link>}
      <Link className="btn btn-plain" href="/notifications" aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'} style={{ position: 'relative', width: 44, padding: 0 }}>
        <Icon name="bell" size={20} />
        {unread > 0 && (
          <span className="mono" style={{ position: 'absolute', top: 4, right: 2, minWidth: 18, height: 18, padding: '0 5px', borderRadius: 999, background: 'var(--accent)', color: '#fff', fontSize: 11, fontWeight: 500, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </Link>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-haspopup="menu" aria-label={`Account menu for ${name}`}
        style={{ width: 44, height: 44, padding: 0, border: 0, borderRadius: 999, background: 'transparent', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <span className="av" style={{ width: 36, height: 36, fontSize: 13, background: avatarColor(u.id) }}>{initials(name)}</span>
      </button>
      {open && (
        <div role="menu" className="card menu">
          <div style={{ padding: '8px 12px 12px', marginBottom: 4, borderBottom: '1px solid var(--border)' }}>
            <div style={{ fontSize: 14, fontWeight: 600 }}>{name}</div>
            {u.handle && <div className="cap mono">@{u.handle}</div>}
          </div>
          {u.handle
            ? <Link role="menuitem" className="menuitem" href={`/u/${u.handle}`}>View profile</Link>
            : <Link role="menuitem" className="menuitem" href="/onboarding">Claim your name</Link>}
          <Link role="menuitem" className="menuitem" href="/dashboard/writing">My writing</Link>
          <Link role="menuitem" className="menuitem" href="/dashboard/profile">Profile and projects</Link>
          <Link role="menuitem" className="menuitem" href="/dashboard/usage">Usage and devices</Link>
          <Link role="menuitem" className="menuitem" href="/connect">Connect the CLI</Link>
          <div className="divider" style={{ margin: '4px 0' }} />
          <button type="button" role="menuitem" className="menuitem" onClick={signOut}>Sign out</button>
        </div>
      )}
    </div>
  );
}
