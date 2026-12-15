'use client';
import { useState } from 'react';
import { api } from '@/lib/api';
import type { PostCard as Card } from '@/lib/community-api';
import { PostCard } from './PostCard';

/** "Load more posts": appends the next page of the same sort/search/topic below the server-rendered first page. */
export function CommunityMore({ sort, q, tag, offset, more: initialMore }: { sort: string; q: string; tag: string; offset: number; more: boolean }) {
  const [posts, setPosts] = useState<Card[]>([]);
  const [more, setMore] = useState(initialMore);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');

  const load = async () => {
    setBusy(true); setError('');
    try {
      const qs = new URLSearchParams({ sort, q, tag, offset: String(offset + posts.length), limit: '10' });
      const r = await api<{ posts: Card[]; more: boolean }>(`/community/posts?${qs}`);
      setPosts((p) => [...p, ...r.posts.filter((n) => !p.some((x) => x.id === n.id))]);
      setMore(r.more);
      setStatus(`${r.posts.length} more ${r.posts.length === 1 ? 'post' : 'posts'} loaded`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {posts.map((p) => <PostCard key={p.id} p={p} />)}
      <span role="status" className="sr-only">{status}</span>
      {error && <p role="alert" className="err" style={{ textAlign: 'center' }}>{error}</p>}
      {more
        ? <button type="button" className="btn btn-secondary" onClick={load} disabled={busy} style={{ alignSelf: 'center', marginTop: 30 }}>{busy ? 'Loading…' : 'Load more posts'}</button>
        : <p className="cap" style={{ marginTop: 30, textAlign: 'center', fontSize: 13 }}>{sort === 'top' ? "That's everything published this week." : "That's everything so far."}</p>}
    </>
  );
}
