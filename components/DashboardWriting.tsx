'use client';
import Link from 'next/link';
import { useEffect, useState, type CSSProperties } from 'react';
import { api } from '@/lib/api';
import { shortDate, when } from '@/lib/community';
import type { EditorPost } from '@/lib/community-api';
import { CompanionCard } from './Dashboard';

type Tab = 'drafts' | 'published';
const TABS: [Tab, string][] = [['drafts', 'Drafts'], ['published', 'Published']];
const EMPTY: Record<Tab, [string, string]> = {
  drafts: ['No drafts', 'Start a post; it saves as you type.'],
  published: ['Nothing published yet', 'Your published posts show here with their upvotes and comments.'],
};

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
const day = (d: Date | string) => shortDate(d).replace(`, ${new Date().getUTCFullYear()}`, '');
const titleOf = (p: EditorPost) => (p.status === 'published' && p.publishedTitle) || p.draft.title.trim() || 'Untitled draft';
function meta(p: EditorPost) {
  if (p.status === 'published') return `Published ${day(p.firstPublishedAt ?? p.publishedAt ?? p.updatedAt)} · ${plural(p.votes, 'upvote')} · ${plural(p.comments, 'comment')}`;
  if (p.status === 'unpublished') return 'Unpublished · the post and its comments are hidden';
  return `Draft · edited ${when(p.updatedAt).replace('Yesterday', 'yesterday')}`;
}
const tabStyle = (on: boolean): CSSProperties => ({
  display: 'inline-flex', alignItems: 'center', gap: 6, minHeight: 44, padding: '0 4px', marginRight: 24, marginBottom: -1,
  border: 0, borderBottom: `2px solid ${on ? 'var(--ink)' : 'transparent'}`, background: 'transparent', cursor: 'pointer',
  color: on ? 'var(--ink)' : 'var(--ink-muted)', font: '500 15px/20px var(--sans)',
});

export function MyWriting() {
  const [posts, setPosts] = useState<EditorPost[] | null>(null);
  const [tab, setTab] = useState<Tab>('drafts');
  const [confirm, setConfirm] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  useEffect(() => { api<EditorPost[]>('/me/posts').then(setPosts).catch((e) => setError(e.message)); }, []);

  const run = async (id: string, f: () => Promise<string>) => {
    setBusy(id); setError(''); setMsg('');
    try { setMsg(await f()); } catch (e) { setError((e as Error).message); }
    setBusy(null);
  };
  const unpublish = (p: EditorPost) => run(p.id, async () => {
    const r = await api<EditorPost>(`/me/posts/${p.id}/unpublish`, 'POST');
    setPosts((ps) => ps!.map((x) => (x.id === p.id ? r : x)));
    return `Unpublished “${titleOf(p)}”. It's in Drafts now.`;
  });
  const remove = (p: EditorPost) => run(p.id, async () => {
    await api(`/me/posts/${p.id}`, 'DELETE');
    setPosts((ps) => ps!.filter((x) => x.id !== p.id));
    setConfirm(null);
    return `Deleted “${titleOf(p)}”.`;
  });

  const isPub = (p: EditorPost) => p.status === 'published';
  const rows = (posts ?? []).filter((p) => isPub(p) === (tab === 'published'));
  const count = (k: Tab) => (posts ?? []).filter((p) => isPub(p) === (k === 'published')).length;

  return (
    <>
      <CompanionCard />
      <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'space-between', gap: 12 }}>
        <h1 className="title" style={{ letterSpacing: '-0.01em' }}>My writing</h1>
        <Link className="btn btn-primary" href="/write">Write a post</Link>
      </div>

      <div role="group" aria-label="Post status" style={{ display: 'flex', flexWrap: 'wrap', borderBottom: '1px solid var(--border)' }}>
        {TABS.map(([k, label]) => (
          <button key={k} type="button" aria-pressed={tab === k} onClick={() => { setTab(k); setConfirm(null); }} style={tabStyle(tab === k)}>
            {label}{posts && <span className="mono" style={{ fontSize: 13, color: 'var(--ink-muted)' }}>{count(k)}</span>}
          </button>
        ))}
      </div>

      <div role="status">{msg && <span className="ok">{msg}</span>}</div>
      {error && <p role="alert" className="err">{error}</p>}

      <div className="card" style={{ overflow: 'hidden' }}>
        {!posts && !error && <div className="muted" style={{ padding: '40px 22px', fontSize: 14 }}>Loading your posts…</div>}
        {rows.map((p, i) => {
          const t = titleOf(p);
          const short = t.length > 48 ? t.slice(0, 46) + '…' : t;
          return (
            <div key={p.id} style={{ padding: '20px 22px', borderTop: i ? '1px solid var(--border)' : 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: '12px 20px' }}>
                <div style={{ flex: '1 1 360px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <Link className="link-quiet serif" href={isPub(p) && p.url ? p.url : `/write/${p.id}`} style={{ fontSize: 19, lineHeight: '26px', fontWeight: 600, overflowWrap: 'anywhere' }}>{t}</Link>
                  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px 12px', fontSize: 13, color: 'var(--ink-muted)' }}>
                    <span>{meta(p)}</span>
                    {isPub(p) && p.hasChanges && <span className="badge b-partial">Has unpublished changes</span>}
                    {p.removed && <span className="badge b-partial">Removed by a moderator</span>}
                  </div>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {isPub(p) && p.url && <Link className="btn btn-secondary btn-sm" href={p.url} aria-label={`View “${t}”`}>View</Link>}
                  <Link className="btn btn-secondary btn-sm" href={`/write/${p.id}`} aria-label={`Edit “${t}”`}>Edit</Link>
                  {isPub(p)
                    ? <button type="button" className="btn btn-plain btn-sm" disabled={busy === p.id} onClick={() => unpublish(p)} aria-label={`Unpublish “${t}”`}>Unpublish</button>
                    : <button type="button" className="btn btn-plain btn-sm" onClick={() => setConfirm(p.id)} aria-label={`Delete “${t}”`}>Delete</button>}
                </div>
              </div>
              {confirm === p.id && (
                <div role="alert" style={{ padding: '12px 14px', borderRadius: 10, background: 'var(--bg-subtle)', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px 14px', fontSize: 14 }}>
                  <span style={{ flex: '1 1 280px' }}>Delete “{short}” for good? This can't be undone.</span>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setConfirm(null)} autoFocus>Cancel</button>
                  <button type="button" className="btn btn-danger btn-sm" disabled={busy === p.id} onClick={() => remove(p)}>Delete</button>
                </div>
              )}
            </div>
          );
        })}
        {posts && rows.length === 0 && (
          <div style={{ padding: '40px 22px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 16, fontWeight: 600 }}>{EMPTY[tab][0]}</span>
            <span style={{ fontSize: 14, color: 'var(--ink-muted)' }}>{EMPTY[tab][1]}</span>
          </div>
        )}
      </div>
      <p className="cap" style={{ fontSize: 13, lineHeight: '19px' }}>Drafts are private. Edits to a published post stay in a draft until you choose Update post.</p>
    </>
  );
}
