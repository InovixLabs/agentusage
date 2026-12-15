'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { api } from '@/lib/api';
import { Icon } from './ui';

/** Who is looking at a post, as far as its buttons care. */
export type Access = 'guest' | 'nohandle' | 'member' | 'author';
export const signinHref = (next: string) => `/signin?next=${encodeURIComponent(next)}`;

const pill: React.CSSProperties = { borderRadius: 999, borderColor: 'var(--border)', color: 'var(--ink-muted)', padding: '0 14px' };
const pressed: React.CSSProperties = { background: 'var(--accent-soft)', borderColor: 'var(--accent)', color: 'var(--accent)' };

/** Upvote · Comment · Share · Report, below the post body. */
export function PostActions({ id, url, title, votes, voted, access }: { id: string; url: string; title: string; votes: number; voted: boolean; access: Access }) {
  const router = useRouter();
  const [vote, setVote] = useState({ voted, votes });
  const [msg, setMsg] = useState('');
  const [toast, setToast] = useState('');
  const inFlight = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const flash = (t: string) => { setToast(t); clearTimeout(timer.current); timer.current = setTimeout(() => setToast(''), 2400); };

  const toggle = async () => {
    if (access === 'guest') return router.push(signinHref(url));
    if (access === 'nohandle') return router.push(`/onboarding?next=${encodeURIComponent(url)}`);
    if (inFlight.current) return;
    inFlight.current = true;
    const prev = vote;
    const next = !vote.voted;
    setVote({ voted: next, votes: Math.max(0, vote.votes + (next ? 1 : -1)) });
    setMsg('');
    try {
      const r = await api<{ voted: boolean; votes: number }>(`/community/posts/${id}/upvote`, next ? 'PUT' : 'DELETE');
      setVote({ voted: r.voted, votes: r.votes });
    } catch (e) {
      setVote(prev);
      setMsg((e as Error).message);
    } finally {
      inFlight.current = false;
    }
  };

  const goComment = (e: React.MouseEvent) => {
    e.preventDefault();
    const box = document.getElementById('new-comment') ?? document.getElementById('join-discussion');
    if (box) { box.scrollIntoView({ block: 'center' }); box.focus(); }
    else document.getElementById('comments')?.scrollIntoView();
  };

  const share = async () => {
    const link = new URL(url, location.origin).href;
    if (navigator.share) {
      try { await navigator.share({ title, url: link }); return; } catch (e) { if ((e as Error).name === 'AbortError') return; }
    }
    try { await navigator.clipboard.writeText(link); flash('Link copied'); } catch { flash(`Copy this link: ${link}`); }
  };

  return (
    <div style={{ marginTop: 36, padding: '14px 0', borderTop: '1px solid var(--border)', borderBottom: '1px solid var(--border)' }}>
      <div className="row" style={{ flexWrap: 'wrap', gap: 10 }}>
        {access === 'author' ? (
          <>
            <button type="button" className="btn btn-secondary" disabled aria-describedby="own-vote" style={pill}>
              <Icon name="up" />Upvote<span className="mono">{vote.votes}</span>
            </button>
            <span id="own-vote" className="cap">You can&apos;t upvote your own post.</span>
          </>
        ) : (
          <button type="button" className="btn btn-secondary" aria-pressed={vote.voted} onClick={toggle} style={{ ...pill, ...(vote.voted ? pressed : {}) }}>
            <Icon name="up" filled={vote.voted} />{vote.voted ? 'Upvoted' : 'Upvote'}<span className="mono">{vote.votes}</span>
            <span className="sr-only">{vote.votes === 1 ? 'upvote' : 'upvotes'}</span>
          </button>
        )}
        <a className="btn btn-secondary" href="#comments" onClick={goComment} style={pill}><Icon name="comment" />Comment</a>
        <button type="button" className="btn btn-secondary" onClick={share} style={pill}><Icon name="share" />Share</button>
        <span style={{ flex: '1 1 auto' }} />
        {access !== 'author' && <ReportButton targetType="post" targetId={id} signedIn={access !== 'guest'} next={url} />}
      </div>
      {msg && <p role="alert" className="err" style={{ marginTop: 10 }}>{msg}</p>}
      <div role="status" aria-live="polite">
        {toast && (
          <div style={{ position: 'fixed', left: '50%', bottom: 24, transform: 'translateX(-50%)', zIndex: 50, maxWidth: 'calc(100% - 32px)', padding: '12px 18px', borderRadius: 10, background: 'var(--ink)', color: '#fff', fontSize: 14, boxShadow: 'var(--shadow-card)', overflowWrap: 'anywhere' }}>
            {toast}
          </div>
        )}
      </div>
    </div>
  );
}

const REASONS = [
  ['spam', 'Spam or self-promotion'],
  ['harassment', 'Harassment or hate'],
  ['off-topic', 'Off-topic (not about building)'],
  ['unsafe', 'Unsafe or malicious link'],
  ['other', 'Something else'],
] as const;

/** "Report" link plus its dialog. Guests are sent to sign in first. */
export function ReportButton({ targetType, targetId, signedIn, next }: { targetType: 'post' | 'comment'; targetId: string; signedIn: boolean; next: string }) {
  const router = useRouter();
  const ref = useRef<HTMLDialogElement>(null);
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  // Closed until first opened, so a long discussion doesn't render a form per comment.
  const [state, setState] = useState<'closed' | 'form' | 'busy' | 'done'>('closed');
  const [error, setError] = useState('');
  const hid = `report-${targetId}`;

  const open = () => {
    if (!signedIn) return router.push(signinHref(next));
    flushSync(() => { setReason(''); setNote(''); setState('form'); setError(''); }); // render the form before showModal moves focus into it
    ref.current?.showModal();
  };
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setState('busy'); setError('');
    try {
      await api('/community/reports', 'POST', { targetType, targetId, reason, note: note.trim() });
      setState('done');
    } catch (err) {
      setError((err as Error).message);
      setState('form');
    }
  };

  return (
    <>
      <button type="button" className="btn btn-plain btn-sm" onClick={open}><Icon name="flag" size={14} />Report</button>
      <dialog ref={ref} className="dialog" aria-labelledby={hid} style={{ width: 460, padding: 28, border: 0 }}>
        {state === 'closed' ? null : state === 'done' ? (
          <div className="col" style={{ gap: 14 }}>
            <h2 id={hid} style={{ fontSize: 22, lineHeight: '28px', fontWeight: 600 }}>Thanks for telling us</h2>
            <p role="status" style={{ fontSize: 15, lineHeight: '24px', color: 'var(--ink-muted)' }}>
              A moderator will review it. Reports don&apos;t remove anything automatically, and the author won&apos;t see who reported.
            </p>
            <button type="button" className="btn btn-secondary" onClick={() => ref.current?.close()} style={{ alignSelf: 'flex-end' }} autoFocus>Close</button>
          </div>
        ) : (
          <form className="col" style={{ gap: 16 }} onSubmit={send}>
            <h2 id={hid} style={{ fontSize: 22, lineHeight: '28px', fontWeight: 600 }}>Report this {targetType}</h2>
            <fieldset style={{ margin: 0, padding: 0, border: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
              <legend className="label" style={{ padding: 0, marginBottom: 8 }}>What&apos;s wrong?</legend>
              {REASONS.map(([k, label]) => (
                <label key={k} className="row" style={{ gap: 10, minHeight: 40, fontSize: 15, cursor: 'pointer' }}>
                  <input type="radio" name={`reason-${targetId}`} value={k} checked={reason === k} onChange={() => setReason(k)} className="check" style={{ width: 16, height: 16, margin: 0 }} />
                  {label}
                </label>
              ))}
            </fieldset>
            <div className="field">
              <label htmlFor={`${hid}-note`} className="label">Details <span style={{ fontWeight: 400, color: 'var(--ink-muted)' }}>(optional)</span></label>
              <textarea id={`${hid}-note`} className="textarea" rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
            </div>
            {error && <p role="alert" className="err">{error}</p>}
            <div className="row" style={{ justifyContent: 'flex-end', flexWrap: 'wrap', gap: 8 }}>
              <button type="button" className="btn btn-secondary" onClick={() => ref.current?.close()}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={!reason || state === 'busy'}>{state === 'busy' ? 'Sending…' : 'Send report'}</button>
            </div>
          </form>
        )}
      </dialog>
    </>
  );
}

/** The author's bar above their own post: status plus Edit / Unpublish / Publish again. */
export function PostOwnerBar({ id, state, hasChanges, votes, comments }: { id: string; state: 'draft' | 'published' | 'unpublished' | 'removed'; hasChanges: boolean; votes: number; comments: number }) {
  const router = useRouter();
  const ref = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ at: 'bar' | 'dialog'; msg: string } | null>(null);
  const live = state === 'published';
  const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const [title, sub] =
    state === 'removed' ? ['Removed by a moderator', "Only you can see this post, and it can't be published again."]
    : live ? ['Your post · Published', hasChanges ? "You have edits that aren't published yet." : `${plural(votes, 'upvote')} · ${plural(comments, 'comment')}`]
    : ['Unpublished · only you can see this post', 'Hidden from Community and your profile.'];

  const act = async (at: 'bar' | 'dialog', fn: () => Promise<unknown>) => {
    setBusy(true); setError(null);
    try { await fn(); ref.current?.close(); router.refresh(); }
    catch (e) { setError({ at, msg: (e as Error).message }); }
    finally { setBusy(false); }
  };
  const unpublish = () => act('dialog', () => api(`/me/posts/${id}/unpublish`, 'POST'));
  const republish = () => act('bar', async () => {
    const { version } = await api<{ version: number }>(`/me/posts/${id}`);
    await api(`/me/posts/${id}/publish`, 'POST', { version });
  });

  return (
    <div style={{ background: live ? 'var(--accent-soft)' : 'var(--partial-soft)', borderBottom: '1px solid var(--border)' }}>
      <div className="wrap" style={{ paddingTop: 12, paddingBottom: 12, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px 16px' }}>
        <div className="col" style={{ flex: '1 1 360px', gap: 2 }}>
          <span style={{ fontSize: 14, fontWeight: 600 }}>{title}</span>
          <span style={{ fontSize: 13, color: 'var(--ink-muted)' }}>{sub}</span>
        </div>
        <Link className="btn btn-secondary btn-sm" href={`/write/${id}`}>Edit</Link>
        {live && <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setError(null); ref.current?.showModal(); }}>Unpublish</button>}
        {state === 'unpublished' && <button type="button" className="btn btn-primary btn-sm" onClick={republish} disabled={busy}>{busy ? 'Publishing…' : 'Publish again'}</button>}
        {error?.at === 'bar' && <p role="alert" className="err" style={{ flexBasis: '100%' }}>{error.msg}</p>}
      </div>
      {live && <dialog ref={ref} className="dialog" aria-labelledby="unpub-h" style={{ width: 480, padding: 28, border: 0 }}>
        <div className="col" style={{ gap: 16 }}>
          <h2 id="unpub-h" style={{ fontSize: 22, lineHeight: '28px', fontWeight: 600 }}>Unpublish this post?</h2>
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: 15, lineHeight: '24px', color: 'var(--ink-muted)', display: 'flex', flexDirection: 'column', gap: 4 }}>
            <li>It leaves Community and your profile.</li>
            <li>Comments are hidden and the link stops working for others.</li>
            <li>Publish again any time: same link, same discussion.</li>
          </ul>
          {error?.at === 'dialog' && <p role="alert" className="err">{error.msg}</p>}
          <div className="row" style={{ justifyContent: 'flex-end', flexWrap: 'wrap', gap: 8 }}>
            <button type="button" className="btn btn-secondary" onClick={() => ref.current?.close()} autoFocus>Keep it published</button>
            <button type="button" className="btn btn-primary" onClick={unpublish} disabled={busy}>{busy ? 'Unpublishing…' : 'Unpublish'}</button>
          </div>
        </div>
      </dialog>}
    </div>
  );
}
