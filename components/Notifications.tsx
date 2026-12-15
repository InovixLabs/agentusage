'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import type { NotificationView, PublicUser } from '@/lib/community-api';
import { when } from '@/lib/community';
import { useMe } from './Shell';
import { Avatar } from './ui';

/** Rows that are no longer available carry no actor, title or text. */
type Item = NotificationView & Partial<{ actor: PublicUser; title: string; href: string; excerpt: string }>;

export function Notifications() {
  const { me, refresh } = useMe();
  const router = useRouter();
  const signedIn = !!me;
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [items, setItems] = useState<Item[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => { if (me === null) router.replace('/signin?next=/notifications'); }, [me, router]);

  const load = useCallback(async () => {
    setError('');
    try { setItems(await api<Item[]>(`/me/notifications${filter === 'unread' ? '?filter=unread' : ''}`)); }
    catch (e) { setError((e as Error).message); }
  }, [filter]);
  useEffect(() => { if (signedIn) load(); }, [signedIn, load]);

  const markRead = async (ids?: string[]) => {
    setError('');
    try {
      await api('/me/notifications/read', 'POST', ids ? { ids } : {});
      setItems((list) => list && list.map((n) => (!ids || ids.includes(n.id) ? { ...n, unread: false } : n)).filter((n) => filter === 'all' || n.unread));
      refresh().catch(() => {}); // updates the bell in the header
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const open = async (e: React.MouseEvent, n: Item) => {
    if (!n.unread) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) { markRead([n.id]); return; }
    e.preventDefault();
    await markRead([n.id]);
    router.push(n.href!);
  };

  if (!me) return <div className="wrap" style={{ paddingTop: 40, minHeight: '50vh' }} aria-busy="true" />;
  const unread = me.unread;

  return (
    <div style={{ maxWidth: 760, margin: '0 auto', padding: '40px 16px 72px', display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'space-between', gap: 12 }}>
        <h1 style={{ fontSize: 28, lineHeight: '34px', fontWeight: 600, letterSpacing: '-0.01em' }}>Notifications</h1>
        <button type="button" className="btn btn-ghost" onClick={() => markRead()} disabled={!unread}>Mark all as read</button>
      </div>
      <div className="seg" role="group" aria-label="Show" style={{ display: 'inline-flex', alignSelf: 'flex-start' }}>
        <button type="button" aria-pressed={filter === 'all'} onClick={() => setFilter('all')} style={{ padding: '0 14px' }}>All</button>
        <button type="button" aria-pressed={filter === 'unread'} onClick={() => setFilter('unread')} style={{ padding: '0 14px' }}>
          Unread <span className="mono">({unread})</span>
        </button>
      </div>

      {error && <p role="alert" className="err">{error}</p>}

      <div className="card" style={{ overflow: 'hidden' }} aria-busy={items === null}>
        {items && items.length > 0 && (
          <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {items.map((n) => (
              <li key={n.id} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: '18px 20px', borderBottom: '1px solid var(--border)', background: n.unread ? 'var(--accent-soft)' : 'var(--bg-card)' }}>
                <span aria-hidden="true" style={{ flex: '0 0 auto', width: 8, height: 8, marginTop: 15, borderRadius: 999, background: n.unread ? 'var(--accent)' : 'transparent' }} />
                {n.available && n.actor ? (
                  <Link href={n.href!} onClick={(e) => open(e, n)} style={{ flex: '1 1 auto', minWidth: 0, display: 'flex', gap: 14, color: 'var(--ink)', textDecoration: 'none' }}>
                    <Avatar user={n.actor} size={36} />
                    <span className="col" style={{ flex: '1 1 auto', minWidth: 0, gap: 4 }}>
                      <span style={{ fontSize: 15, lineHeight: '23px', fontWeight: n.unread ? 600 : 400, overflowWrap: 'anywhere' }}>
                        {n.actor.displayName} {n.type === 'reply' ? 'replied to your comment on' : 'commented on your post'} “{n.title}”
                      </span>
                      {n.excerpt && <span className="serif" style={{ fontSize: 15, lineHeight: '23px', color: 'var(--ink-muted)', overflowWrap: 'anywhere' }}>“{n.excerpt}”</span>}
                      <span className="cap">{when(n.createdAt)}{n.unread && ' · Unread'}</span>
                    </span>
                  </Link>
                ) : (
                  <div style={{ flex: '1 1 auto', display: 'flex', gap: 14 }}>
                    <span aria-hidden="true" style={{ flex: '0 0 auto', width: 36, height: 36, borderRadius: 999, background: 'var(--border)' }} />
                    <span className="col" style={{ gap: 4 }}>
                      <span style={{ fontSize: 15, lineHeight: '23px', color: 'var(--ink-muted)' }}>A post you commented on is no longer available.</span>
                      <span className="cap">{when(n.createdAt)}{n.unread && ' · Unread'}</span>
                    </span>
                  </div>
                )}
                {n.unread && <button type="button" className="btn btn-ghost btn-sm" onClick={() => markRead([n.id])}>Mark as read</button>}
              </li>
            ))}
          </ul>
        )}
        {items && items.length === 0 && (
          <div className="col" style={{ padding: '40px 20px', textAlign: 'center', gap: 6 }}>
            <span style={{ fontSize: 16, fontWeight: 600 }}>You&apos;re all caught up</span>
            <span style={{ fontSize: 14, color: 'var(--ink-muted)' }}>New comments and replies will show up here.</span>
          </div>
        )}
        {!items && !error && <p className="cap" role="status" style={{ padding: '40px 20px', textAlign: 'center' }}>Loading notifications…</p>}
      </div>
      <p className="cap" style={{ fontSize: 13, lineHeight: '19px' }}>
        You&apos;re notified about comments on your posts and replies to your comments. Upvotes don&apos;t send notifications.
      </p>
    </div>
  );
}
