'use client';
import Link from 'next/link';
import { useState } from 'react';
import { api } from '@/lib/api';
import type { CommentView, PublicUser } from '@/lib/community-api';
import { when } from '@/lib/community';
import { ReportButton, signinHref } from './PostActions';
import { Avatar } from './ui';

const HINT = 'Plain text, links and code. Be specific and kind.';
const count = (list: CommentView[]) => list.reduce((n, c) => n + (c.state === 'ok' ? 1 : 0) + (c.replies?.length ?? 0), 0);

/**
 * Comments under a post: one level of replies, edit/delete your own, report others'.
 * `me` is the signed-in viewer (null for guests); `banned` hides the composer.
 */
export function Discussion({ postId, url, initial, me, banned }: { postId: string; url: string; initial: CommentView[]; me: PublicUser | null; banned: boolean }) {
  const [list, setList] = useState(initial);
  const [draft, setDraft] = useState('');
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState<{ at: string; msg: string } | null>(null);
  const [status, setStatus] = useState('');
  const canWrite = !!me?.handle && !banned;

  /** Runs one write, then re-reads the discussion. `at` says where to show an error. */
  const run = async (at: string, fn: () => Promise<unknown>, done: string) => {
    setBusy(at); setError(null); setStatus('');
    try {
      await fn();
      setList(await api<CommentView[]>(`/community/posts/${postId}/comments`));
      setStatus(done);
      return true;
    } catch (e) {
      setError({ at, msg: (e as Error).message });
      return false;
    } finally {
      setBusy('');
    }
  };
  const errorAt = (at: string) => error?.at === at && <p role="alert" className="err">{error.msg}</p>;

  const post = async () => {
    if (await run('new', () => api(`/community/posts/${postId}/comments`, 'POST', { body: draft }), 'Comment posted.')) setDraft('');
  };
  const reply = async (parentId: string) => {
    if (await run(`reply:${parentId}`, () => api(`/community/posts/${postId}/comments`, 'POST', { body: replyDraft, parentId }), 'Reply posted.')) {
      setReplyTo(null); setReplyDraft('');
    }
  };
  const save = async (id: string) => {
    if (await run(`edit:${id}`, () => api(`/community/comments/${id}`, 'PATCH', { body: editDraft }), 'Comment updated.')) setEditing(null);
  };
  const remove = (id: string) => {
    if (confirm('Delete this comment? This cannot be undone.')) run(`c:${id}`, () => api(`/community/comments/${id}`, 'DELETE'), 'Comment deleted.');
  };

  const comment = (c: CommentView, top: boolean) => {
    if (c.state !== 'ok') {
      return (
        <p id={`c-${c.id}`} style={{ padding: '4px 0', fontSize: 14, fontStyle: 'italic', color: 'var(--ink-muted)' }}>
          {c.state === 'removed' ? 'Removed by a moderator.' : 'This comment was deleted.'}
        </p>
      );
    }
    const a = c.author!;
    return (
      <div id={`c-${c.id}`} style={{ display: 'flex', gap: top ? 12 : 10, scrollMarginTop: 96 }}>
        <Avatar user={a} size={top ? 36 : 28} link />
        <div className="col" style={{ flex: '1 1 auto', minWidth: 0, gap: 4 }}>
          <div className="row" style={{ flexWrap: 'wrap', gap: 8, fontSize: 14 }}>
            {a.handle ? <Link className="link-quiet" href={`/u/${a.handle}`} style={{ fontWeight: 600 }}>{a.displayName}</Link> : <span style={{ fontWeight: 600 }}>{a.displayName}</span>}
            {c.byPostAuthor && <span className="badge b-accent" style={{ padding: '1px 8px' }}>Author</span>}
            <span className="muted">
              <time dateTime={c.createdAt} suppressHydrationWarning>{when(c.createdAt)}</time>
              {c.edited && ' · edited'}
            </span>
          </div>
          {editing === c.id ? (
            <div className="col" style={{ gap: 8, marginTop: 4 }}>
              <label htmlFor={`edit-${c.id}`} className="sr-only">Edit your comment</label>
              <textarea id={`edit-${c.id}`} className="textarea" rows={3} maxLength={5000} value={editDraft} onChange={(e) => setEditDraft(e.target.value)} autoFocus />
              {errorAt(`edit:${c.id}`)}
              <div className="row" style={{ gap: 8, justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-plain btn-sm" onClick={() => setEditing(null)}>Cancel</button>
                <button type="button" className="btn btn-primary btn-sm" disabled={!editDraft.trim() || busy === `edit:${c.id}`} onClick={() => save(c.id)}>Save</button>
              </div>
            </div>
          ) : (
            <div className="comment-body" style={{ fontSize: top ? 16 : 15, lineHeight: top ? '26px' : '25px', overflowWrap: 'break-word' }} dangerouslySetInnerHTML={{ __html: c.html }} />
          )}
          {editing !== c.id && (
            <div className="row" style={{ gap: 4, marginLeft: -12, flexWrap: 'wrap' }}>
              {top && canWrite && (
                <button type="button" className="btn btn-plain btn-sm" aria-expanded={replyTo === c.id}
                  onClick={() => { setReplyTo(replyTo === c.id ? null : c.id); setReplyDraft(''); setError(null); }}>Reply</button>
              )}
              {c.mine && (
                <>
                  <button type="button" className="btn btn-plain btn-sm" onClick={() => { setEditing(c.id); setEditDraft(c.body ?? ''); setError(null); }}>Edit</button>
                  <button type="button" className="btn btn-plain btn-sm" disabled={busy === `c:${c.id}`} onClick={() => remove(c.id)}>Delete</button>
                </>
              )}
              {!c.mine && <ReportButton targetType="comment" targetId={c.id} signedIn={!!me} next={`${url}#c-${c.id}`} />}
            </div>
          )}
          {errorAt(`c:${c.id}`)}
        </div>
      </div>
    );
  };

  const n = count(list);
  return (
    <section id="comments" aria-labelledby="disc-h" style={{ marginTop: 48, display: 'flex', flexDirection: 'column', gap: 24, scrollMarginTop: 80 }}>
      <h2 id="disc-h" style={{ fontSize: 22, lineHeight: '28px', fontWeight: 600 }}>
        Discussion <span className="mono" style={{ fontSize: 18, color: 'var(--ink-muted)' }}>({n})</span>
      </h2>

      {canWrite && (
        <div style={{ display: 'flex', gap: 12 }}>
          <Avatar user={me!} size={36} />
          <div className="col" style={{ flex: '1 1 auto', minWidth: 0, gap: 10 }}>
            <label htmlFor="new-comment" className="sr-only">Add a comment</label>
            <textarea id="new-comment" className="textarea" rows={3} maxLength={5000} placeholder="Add to the discussion" aria-describedby="comment-hint"
              value={draft} onChange={(e) => setDraft(e.target.value)} />
            {errorAt('new')}
            <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'space-between', gap: 10 }}>
              <span id="comment-hint" className="cap">{HINT}</span>
              <button type="button" className="btn btn-primary btn-sm" disabled={!draft.trim() || busy === 'new'} onClick={post}>{busy === 'new' ? 'Posting…' : 'Comment'}</button>
            </div>
          </div>
        </div>
      )}

      {!me && (
        <div className="card" style={{ padding: 22, display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 14 }}>
          <div className="col" style={{ flex: '1 1 320px', gap: 4 }}>
            <span style={{ fontSize: 16, fontWeight: 600 }}>Join the discussion</span>
            <span style={{ fontSize: 14, lineHeight: '21px', color: 'var(--ink-muted)' }}>Anyone can read. Sign in to comment, reply or upvote. You&apos;ll come straight back to this post.</span>
          </div>
          <Link id="join-discussion" className="btn btn-primary" href={signinHref(`${url}#comments`)}>Continue</Link>
        </div>
      )}

      {me && !me.handle && !banned && (
        <div className="card" style={{ padding: 22, display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 14 }}>
          <span style={{ flex: '1 1 320px', fontSize: 14, lineHeight: '21px', color: 'var(--ink-muted)' }}>Comments show your public name. Claim one first, then you&apos;ll come back here.</span>
          <Link id="join-discussion" className="btn btn-primary" href={`/onboarding?next=${encodeURIComponent(`${url}#comments`)}`}>Claim your name to comment</Link>
        </div>
      )}

      {me && banned && (
        <p style={{ padding: 16, borderRadius: 10, background: 'var(--bg-subtle)', fontSize: 14, color: 'var(--ink-muted)' }}>
          Your account can no longer comment, post or vote in Community.
        </p>
      )}

      <p role="status" className="sr-only">{status}</p>

      {list.length === 0 && (
        <div className="col" style={{ padding: '28px 0', gap: 6, borderTop: '1px solid var(--border)' }}>
          <span style={{ fontSize: 16, fontWeight: 600 }}>No comments yet</span>
          <span style={{ fontSize: 15, lineHeight: '24px', color: 'var(--ink-muted)' }}>Start the discussion. A question about one specific step is a great first comment.</span>
        </div>
      )}

      {list.map((c) => (
        <div key={c.id} className="col" style={{ paddingTop: 20, borderTop: '1px solid var(--border)', gap: 14 }}>
          {comment(c, true)}
          {(c.replies?.length || replyTo === c.id) ? (
            <div className="col" style={{ marginLeft: 48, gap: 14 }}>
              {c.replies?.map((r) => <div key={r.id}>{comment(r, false)}</div>)}
              {replyTo === c.id && (
                <div className="col" style={{ gap: 8 }}>
                  <label htmlFor={`reply-${c.id}`} className="label">Reply to {c.author?.displayName ?? 'this thread'}</label>
                  <textarea id={`reply-${c.id}`} className="textarea" rows={2} maxLength={5000} value={replyDraft} onChange={(e) => setReplyDraft(e.target.value)} aria-describedby="comment-hint" autoFocus />
                  {errorAt(`reply:${c.id}`)}
                  <div className="row" style={{ gap: 8, justifyContent: 'flex-end' }}>
                    <button type="button" className="btn btn-plain btn-sm" onClick={() => { setReplyTo(null); setReplyDraft(''); }}>Cancel</button>
                    <button type="button" className="btn btn-primary btn-sm" disabled={!replyDraft.trim() || busy === `reply:${c.id}`} onClick={() => reply(c.id)}>
                      {busy === `reply:${c.id}` ? 'Posting…' : 'Reply'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : null}
        </div>
      ))}
    </section>
  );
}
