'use client';
// The writing screen (design: Write.dc.html). Autosave writes only the private draft; the public post changes on Publish / Update post.
import Image from '@tiptap/extension-image';
import { EditorContent, useEditor, useEditorState, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BrandMark } from '@/app/brand-mark';
import { api } from '@/lib/api';
import { avatarColor, initials, MAX_TAGS, TAGS } from '@/lib/community';
import type { EditorPost, ProjectView } from '@/lib/community-api';
import type { PostDraft } from '@/lib/db';
import { emptyDoc, excerpt, isEmpty, readMinutes, render, sanitize, type RichDoc } from '@/lib/richtext';
import { useMe } from './Shell';
import { Icon } from './ui';

type Save = 'saved' | 'dirty' | 'saving' | 'failed' | 'conflict';
const RETRY_SECONDS = 12;
const blankDraft = (): PostDraft => ({ title: '', body: emptyDoc(), cover: null, coverAlt: '', tags: [], projectId: null });
const localKey = (id: string | null) => `au-draft:${id ?? 'new'}`;
type Local = { draft: PostDraft; baseVersion: number };
function readLocal(id: string | null): Local | null {
  try { return JSON.parse(localStorage.getItem(localKey(id)) ?? 'null'); } catch { return null; }
}
function writeLocal(id: string | null, v: Local | null) {
  try { if (v) localStorage.setItem(localKey(id), JSON.stringify(v)); else localStorage.removeItem(localKey(id)); } catch { /* private mode: the server copy is all we have */ }
}

async function upload(file: File): Promise<string> {
  if (file.size > 5 * 1024 * 1024) throw new Error('Images can be up to 5 MB');
  const res = await fetch('/api/assets', { method: 'POST', body: file, headers: { 'content-type': file.type || 'application/octet-stream' }, credentials: 'same-origin' });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? 'Upload failed');
  return data.url;
}

export function Write({ id: initialId }: { id: string | null }) {
  const { me } = useMe();
  const router = useRouter();
  const [id, setId] = useState(initialId);
  const [post, setPost] = useState<EditorPost | null>(null);
  const [draft, setDraft] = useState<PostDraft | null>(initialId ? null : blankDraft());
  const [save, setSave] = useState<Save>('saved');
  const [savedOnce, setSavedOnce] = useState(false);
  const [problem, setProblem] = useState('');
  const [retryIn, setRetryIn] = useState(0);
  const [preview, setPreview] = useState(false);
  const [dialog, setDialog] = useState<null | 'publish' | 'done'>(null);
  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState('');
  const [projects, setProjects] = useState<ProjectView[]>([]);
  const [loadError, setLoadError] = useState('');
  /** Bumped whenever the draft is replaced from outside the editor (server load, local restore). */
  const [docKey, setDocKey] = useState(0);

  // Refs so the debounced saver always sees the latest values.
  const latest = useRef<{ id: string | null; draft: PostDraft | null; version: number }>({ id: initialId, draft: initialId ? null : draft, version: 0 });
  const inFlight = useRef<Promise<void> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (me === null) router.replace(`/signin?next=${encodeURIComponent(initialId ? `/write/${initialId}` : '/write')}`);
    else if (me && !me.user.handle) router.replace(`/onboarding?next=${encodeURIComponent(initialId ? `/write/${initialId}` : '/write')}`);
  }, [me, initialId, router]);

  // Load the draft (and any copy this browser kept while the server was unreachable).
  useEffect(() => {
    if (!me?.user.handle) return;
    api<ProjectView[]>('/me/projects').then(setProjects).catch(() => {});
    if (!initialId) {
      const local = readLocal(null);
      if (local) { setDraft(local.draft); latest.current.draft = local.draft; setSave('dirty'); setDocKey((k) => k + 1); }
      return;
    }
    api<EditorPost>(`/me/posts/${initialId}`).then((p) => {
      setPost(p);
      latest.current = { id: p.id, draft: p.draft, version: p.version };
      const local = readLocal(p.id);
      // Only reapply a local copy made from the version the server still has; otherwise the server's is newer.
      if (local && local.baseVersion === p.version) { setDraft(local.draft); latest.current.draft = local.draft; setSave('dirty'); }
      else { writeLocal(p.id, null); setDraft(p.draft); }
      setDocKey((k) => k + 1);
    }).catch((e) => setLoadError(e.message));
  }, [me?.user.handle, initialId]);

  const doSave = useCallback(async () => {
    const { draft: d, version } = latest.current;
    if (!d) return;
    setSave('saving');
    try {
      let p: EditorPost;
      if (!latest.current.id) {
        p = await api<EditorPost>('/me/posts', 'POST', { draft: d });
        writeLocal(null, null);
        latest.current.id = p.id;
        setId(p.id);
        window.history.replaceState(null, '', `/write/${p.id}`);
      } else {
        p = await api<EditorPost>(`/me/posts/${latest.current.id}`, 'PATCH', { version, draft: d });
      }
      latest.current.version = p.version;
      setPost(p);
      // Keep edits typed while this request was in flight.
      if (latest.current.draft === d) { writeLocal(p.id, null); setSave('saved'); setSavedOnce(true); setProblem(''); }
      else setSave('dirty');
    } catch (e) {
      const status = (e as { status?: number }).status;
      writeLocal(latest.current.id, { draft: d, baseVersion: version });
      if (status === 409) { setSave('conflict'); setProblem((e as Error).message); return; }
      setSave('failed');
      // Network or server trouble: retry on a timer. A rejected change (4xx) waits for the author.
      setProblem(!status || status >= 500 ? '' : (e as Error).message);
      if (!status || status >= 500 || status === 429) setRetryIn(RETRY_SECONDS);
    }
  }, []);

  const flush = useCallback(async () => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    while (inFlight.current) await inFlight.current;
    const run = doSave().finally(() => { inFlight.current = null; });
    inFlight.current = run;
    await run;
  }, [doSave]);

  const change = useCallback((patch: Partial<PostDraft>) => {
    setDraft((cur) => {
      const next = { ...(cur ?? blankDraft()), ...patch };
      latest.current.draft = next;
      return next;
    });
    setSave((s) => (s === 'conflict' ? s : 'dirty'));
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { if (!inFlight.current) flush(); else timer.current = setTimeout(() => flush(), 800); }, 1200);
  }, [flush]);

  // Retry countdown after a failed save.
  useEffect(() => {
    if (save !== 'failed' || retryIn <= 0) return;
    const t = setTimeout(() => { if (retryIn === 1) flush(); setRetryIn(retryIn - 1); }, 1000);
    return () => clearTimeout(t);
  }, [save, retryIn, flush]);

  // Warn before leaving with unsaved work.
  useEffect(() => {
    if (save === 'saved') return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [save]);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3] }, underline: false, link: { openOnClick: false, autolink: true, protocols: ['http', 'https', 'mailto'] } }),
      Image.configure({ inline: false }),
    ],
    content: draft?.body ?? emptyDoc(),
    immediatelyRender: false,
    editorProps: { attributes: { class: 'article ed', role: 'textbox', 'aria-multiline': 'true', 'aria-label': 'Post body' } },
    onUpdate: ({ editor: ed }) => change({ body: ed.getJSON() as RichDoc }),
  });
  useEffect(() => {
    if (editor && latest.current.draft) editor.commands.setContent(latest.current.draft.body, { emitUpdate: false });
  }, [editor, docKey]);

  const titleRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const t = titleRef.current;
    if (t) { t.style.height = 'auto'; t.style.height = `${t.scrollHeight}px`; }
  }, [draft?.title, preview]);

  const coverInput = useRef<HTMLInputElement>(null);
  const [coverBusy, setCoverBusy] = useState(false);
  const [coverError, setCoverError] = useState('');
  const pickCover = async (f: File | undefined) => {
    if (!f) return;
    setCoverBusy(true); setCoverError('');
    try { change({ cover: await upload(f) }); } catch (e) { setCoverError((e as Error).message); } finally { setCoverBusy(false); }
  };

  const openPublish = async () => {
    setPublishError('');
    await flush();
    setDialog('publish');
  };
  const publish = async () => {
    setPublishing(true); setPublishError('');
    try {
      await flush();
      const p = await api<EditorPost>(`/me/posts/${latest.current.id}/publish`, 'POST', { version: latest.current.version });
      setPost(p);
      setDialog('done');
    } catch (e) { setPublishError((e as Error).message); } finally { setPublishing(false); }
  };

  if (loadError) {
    return (
      <div className="page" style={{ maxWidth: 720 }}>
        <h1 className="title">This draft isn't available</h1>
        <p className="muted">{loadError}</p>
        <Link className="btn btn-secondary" href="/dashboard/writing" style={{ alignSelf: 'flex-start' }}>Back to My writing</Link>
      </div>
    );
  }
  if (!me?.user.handle || !draft) return null;

  const u = me.user;
  const name = u.displayName || u.handle!;
  const isLive = post?.status === 'published';
  const removed = !!post?.removed;
  const statusWord = removed ? 'Removed' : post?.status === 'published' ? (post.hasChanges ? 'Published · edits not live yet' : 'Published') : post?.status === 'unpublished' ? 'Unpublished' : 'Draft';
  const saveText = save === 'saving' ? 'Saving…' : save === 'failed' ? 'Not saved' : save === 'conflict' ? 'Not saved' : save === 'dirty' ? 'Unsaved changes' : savedOnce ? 'Saved just now' : id ? 'Saved' : 'Not saved yet';
  const canPublish = save === 'saved' && !!id && !!draft.title.trim() && !removed && !publishing;
  const doc = sanitize(draft.body);

  return (
    <div style={{ minHeight: '100vh', background: '#fff' }}>
      <header style={{ position: 'sticky', top: 0, zIndex: 20, background: '#fff', borderBottom: '1px solid var(--border)' }}>
        <div className="row" style={{ maxWidth: 1120, margin: '0 auto', padding: '10px 24px', flexWrap: 'wrap', gap: '10px 16px' }}>
          <Link href="/community" aria-label="Back to Community" className="row"><BrandMark size={28} /></Link>
          <span style={{ fontSize: 14, fontWeight: 500 }}>{statusWord}</span>
          <span role="status" className="row" style={{ gap: 6, fontSize: 13, color: save === 'failed' || save === 'conflict' ? 'var(--partial)' : 'var(--ink-muted)' }}>
            {save === 'saved' && id && <Icon name="check" size={14} />}{saveText}
          </span>
          <Link href="/dashboard/writing" style={{ fontSize: 13 }}>My writing</Link>
          <span className="grow" />
          <button type="button" className="btn btn-plain" aria-pressed={preview} onClick={() => setPreview(!preview)}>{preview ? 'Back to editing' : 'Preview'}</button>
          <button type="button" className="btn btn-primary" disabled={!canPublish} onClick={openPublish}>{isLive ? 'Update post' : 'Publish'}</button>
          <span className="av" aria-hidden="true" style={{ width: 32, height: 32, fontSize: 12, background: avatarColor(u.id) }}>{initials(name)}</span>
        </div>
      </header>

      {(save === 'failed' || save === 'conflict' || removed) && (
        <div role="alert" style={{ background: 'var(--partial-soft)', borderBottom: '1px solid #FDE68A' }}>
          <div className="row" style={{ maxWidth: 1120, margin: '0 auto', padding: '12px 24px', flexWrap: 'wrap', gap: '10px 16px', fontSize: 14 }}>
            <svg width="18" height="18" viewBox="0 0 16 16" fill="none" stroke="var(--partial)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M8 2l6.5 11.5h-13z" /><path d="M8 6.5v3" /><path d="M8 11.5v.01" /></svg>
            {removed ? (
              <span style={{ flex: '1 1 360px' }}><strong style={{ color: 'var(--partial)' }}>Removed by a moderator.</strong> You can still edit your draft, but this post can't be published again.</span>
            ) : save === 'conflict' ? (
              <>
                <span style={{ flex: '1 1 360px' }}><strong style={{ color: 'var(--partial)' }}>Not saved.</strong> {problem} Your changes are kept in this browser.</span>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => { writeLocal(id, null); window.location.reload(); }}>Reload the latest version</button>
              </>
            ) : problem ? (
              <>
                <span style={{ flex: '1 1 360px' }}><strong style={{ color: 'var(--partial)' }}>Not saved.</strong> {problem}</span>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => flush()}>Try again</button>
              </>
            ) : (
              <>
                <span style={{ flex: '1 1 360px' }}><strong style={{ color: 'var(--partial)' }}>Not saved.</strong> We couldn't reach the server. Your changes are kept in this browser{retryIn > 0 ? <> and we'll retry in <span className="mono">{retryIn}</span> s</> : ''}. Publishing waits until it's saved.</span>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setRetryIn(0); flush(); }}>Retry now</button>
              </>
            )}
          </div>
        </div>
      )}

      <div style={{ padding: '40px 24px 96px' }}>
        {!preview ? (
          <div className="col" style={{ maxWidth: 720, margin: '0 auto', gap: 22 }}>
            {draft.cover ? (
              <div className="col" style={{ gap: 10 }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={draft.cover} alt={draft.coverAlt} style={{ width: '100%', maxHeight: 360, objectFit: 'cover', borderRadius: 12, border: '1px solid var(--border)' }} />
                <div className="row" style={{ flexWrap: 'wrap', gap: 8, alignItems: 'flex-end' }}>
                  <label className="field" style={{ flex: '1 1 320px' }}>
                    <span className="label">Describe the image for people who can't see it</span>
                    <input className="input full" value={draft.coverAlt} maxLength={300} onChange={(e) => change({ coverAlt: e.target.value })} />
                  </label>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => change({ cover: null, coverAlt: '' })}>Remove</button>
                </div>
              </div>
            ) : (
              <div className="col" style={{ gap: 4, alignItems: 'flex-start' }}>
                <button type="button" className="btn btn-plain btn-sm" style={{ marginLeft: -12 }} disabled={coverBusy} onClick={() => coverInput.current?.click()}>
                  <Icon name="image" />{coverBusy ? 'Uploading…' : 'Add a cover image'}
                </button>
                {coverError && <span role="alert" className="err">{coverError}</span>}
              </div>
            )}
            <input ref={coverInput} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => { pickCover(e.target.files?.[0]); e.target.value = ''; }} />

            <label htmlFor="title" className="sr-only">Title</label>
            <textarea id="title" ref={titleRef} rows={1} placeholder="Title" value={draft.title} maxLength={150}
              onChange={(e) => change({ title: e.target.value.replace(/\n/g, ' ') })}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); editor?.commands.focus('start'); } }}
              className="serif" style={{ width: '100%', border: 0, outline: 'none', resize: 'none', background: 'transparent', fontSize: 40, lineHeight: '50px', fontWeight: 600, letterSpacing: '-0.015em', color: 'var(--ink)', padding: 0, overflow: 'hidden' }} />

            {editor && <Toolbar editor={editor} />}
            <div style={{ position: 'relative' }}>
              {editor?.isEmpty && <span aria-hidden="true" className="serif" style={{ position: 'absolute', top: 0, left: 0, fontSize: 20, lineHeight: '32px', color: 'var(--ink-faint)', pointerEvents: 'none' }}>Tell people what you built, asked or learned…</span>}
              <EditorContent editor={editor} />
            </div>

            <div className="col" style={{ marginTop: 16, paddingTop: 24, borderTop: '1px solid var(--border)', gap: 22 }}>
              <div className="col" style={{ gap: 10 }}>
                <div className="row" style={{ justifyContent: 'space-between', gap: 12 }}><span className="label">Tags</span><span className="cap">{draft.tags.length} of {MAX_TAGS}</span></div>
                <div role="group" aria-label="Tags" className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
                  {TAGS.map((t) => {
                    const on = draft.tags.includes(t);
                    return (
                      <button key={t} type="button" className="chip" aria-pressed={on} disabled={!on && draft.tags.length >= MAX_TAGS}
                        onClick={() => change({ tags: on ? draft.tags.filter((x) => x !== t) : [...draft.tags, t] })}>{t}</button>
                    );
                  })}
                </div>
                <span className="cap">Tags help people find your post. Pick up to three.</span>
              </div>
              <label className="field" style={{ maxWidth: 360 }}>
                <span className="label">Related project <span style={{ fontWeight: 400, color: 'var(--ink-muted)' }}>(optional)</span></span>
                <select className="select full" value={draft.projectId ?? ''} onChange={(e) => change({ projectId: e.target.value || null })}>
                  <option value="">None</option>
                  {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
                {!projects.length && <span className="cap"><Link href="/dashboard/profile">Add a project</Link> to link it here.</span>}
              </label>
            </div>
          </div>
        ) : (
          <div className="col" style={{ maxWidth: 720, margin: '0 auto', gap: 20 }}>
            <div style={{ padding: '10px 14px', borderRadius: 10, background: 'var(--accent-soft)', fontSize: 14 }}>Preview. Only you can see this. It's how the post will look once published.</div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {draft.cover && <img src={draft.cover} alt={draft.coverAlt} style={{ width: '100%', borderRadius: 12 }} />}
            <h1 className="serif" style={{ margin: '8px 0 0', fontSize: 40, lineHeight: '50px', fontWeight: 600, letterSpacing: '-0.015em' }}>{draft.title || 'Untitled'}</h1>
            <div className="row" style={{ gap: 10, fontSize: 14, color: 'var(--ink-muted)' }}>
              <span className="av" aria-hidden="true" style={{ width: 36, height: 36, fontSize: 13, background: avatarColor(u.id) }}>{initials(name)}</span>
              <span><strong style={{ color: 'var(--ink)', fontWeight: 600 }}>{name}</strong> · {readMinutes(doc)} min read</span>
            </div>
            {/* render() escapes all text and only emits allowlisted tags (lib/richtext.ts). */}
            <div className="article" style={{ marginTop: 12 }} dangerouslySetInnerHTML={{ __html: isEmpty(doc) ? '<p>Nothing written yet.</p>' : render(doc) }} />
          </div>
        )}
      </div>

      {dialog && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 40, background: 'rgba(17,24,39,.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}
          onKeyDown={(e) => { if (e.key === 'Escape' && !publishing) setDialog(null); }}>
          <div role="dialog" aria-modal="true" aria-labelledby="pub-h" className="card col" style={{ width: '100%', maxWidth: 540, maxHeight: 'calc(100% - 32px)', overflowY: 'auto', padding: 28, gap: 18 }}>
            {dialog === 'publish' ? (
              <>
                <h2 id="pub-h" style={{ fontSize: 22, lineHeight: '28px', fontWeight: 600 }}>{isLive ? 'Update your post' : 'Publish to Community'}</h2>
                <div className="col" style={{ padding: 16, border: '1px solid var(--border)', borderRadius: 12, gap: 6 }}>
                  <span className="cap">{name} · in {draft.tags[0] ?? 'Community'}</span>
                  <span className="serif" style={{ fontSize: 19, lineHeight: '26px', fontWeight: 600 }}>{draft.title}</span>
                  <span style={{ fontSize: 14, lineHeight: '21px', color: 'var(--ink-muted)' }}>{excerpt(doc, 140)}</span>
                  <span className="cap">{draft.tags.length ? draft.tags.join(' · ') : 'No tags'}</span>
                </div>
                <p style={{ padding: '12px 14px', borderRadius: 10, background: 'var(--bg-subtle)', fontSize: 13, lineHeight: '20px' }}>
                  {isLive
                    ? 'The public post changes to this version. Its link, upvotes and comments stay the same.'
                    : 'Publishing makes the title, body, cover and tags public under your name and adds the post to your profile. Your agent usage stays private.'}
                </p>
                {publishError && <p role="alert" className="err">{publishError}</p>}
                <div className="row" style={{ justifyContent: 'flex-end', flexWrap: 'wrap', gap: 8 }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setDialog(null)} disabled={publishing}>Keep editing</button>
                  <button type="button" className="btn btn-primary" onClick={publish} disabled={publishing} autoFocus>
                    {publishing ? (isLive ? 'Updating…' : 'Publishing…') : isLive ? 'Update post' : 'Publish now'}
                  </button>
                </div>
              </>
            ) : (
              <>
                <span aria-hidden="true" style={{ width: 40, height: 40, borderRadius: 999, background: 'var(--connected-soft)', color: 'var(--connected)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name="check" size={20} /></span>
                <h2 id="pub-h" style={{ fontSize: 22, lineHeight: '28px', fontWeight: 600 }}>Your post is live</h2>
                <p style={{ fontSize: 15, lineHeight: '24px', color: 'var(--ink-muted)' }}>It's in Community under Latest, and on your profile's Writing tab. You'll get a notification when someone comments.</p>
                <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
                  <Link className="btn btn-primary" href={post?.url ?? '/community'} autoFocus>View post</Link>
                  <button type="button" className="btn btn-secondary" onClick={() => setDialog(null)}>Keep editing</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

const TOOL: React.CSSProperties = { width: 36, height: 36, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', border: 0, borderRadius: 8, cursor: 'pointer', fontSize: 14, fontWeight: 600 };

function Toolbar({ editor }: { editor: Editor }) {
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      h: e.isActive('heading', { level: 2 }), h3: e.isActive('heading', { level: 3 }), b: e.isActive('bold'), i: e.isActive('italic'),
      link: e.isActive('link'), ul: e.isActive('bulletList'), ol: e.isActive('orderedList'), quote: e.isActive('blockquote'),
      code: e.isActive('codeBlock'), image: e.isActive('image'), href: (e.getAttributes('link').href as string) ?? '', alt: (e.getAttributes('image').alt as string) ?? '',
    }),
  });
  const [linking, setLinking] = useState(false);
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const altRef = useRef<HTMLInputElement>(null);
  const tool = (on: boolean): React.CSSProperties => ({ ...TOOL, background: on ? 'var(--accent-soft)' : 'transparent', color: on ? 'var(--accent)' : 'var(--ink-muted)' });

  const applyLink = () => {
    const v = url.trim();
    if (!v) editor.chain().focus().extendMarkRange('link').unsetLink().run();
    else editor.chain().focus().extendMarkRange('link').setLink({ href: /^(https?:|mailto:)/.test(v) ? v : `https://${v}` }).run();
    setLinking(false);
  };
  const addImage = async (f: File | undefined) => {
    if (!f) return;
    setBusy(true); setErr('');
    try {
      const src = await upload(f);
      editor.chain().focus().setImage({ src, alt: '' }).run();
      setTimeout(() => altRef.current?.focus(), 50);
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <div className="col" style={{ position: 'sticky', top: 61, zIndex: 5, gap: 8, alignSelf: 'flex-start', maxWidth: '100%' }}>
      <div role="toolbar" aria-label="Formatting" className="row" style={{ flexWrap: 'wrap', gap: 2, padding: 4, border: '1px solid var(--border)', borderRadius: 10, background: '#fff' }}>
        <button type="button" style={tool(s.h)} aria-label="Heading" aria-pressed={s.h} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}>H</button>
        <button type="button" style={{ ...tool(s.h3), fontSize: 12 }} aria-label="Subheading" aria-pressed={s.h3} onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}>H3</button>
        <button type="button" style={{ ...tool(s.b), fontWeight: 700 }} aria-label="Bold" aria-pressed={s.b} onClick={() => editor.chain().focus().toggleBold().run()}>B</button>
        <button type="button" style={{ ...tool(s.i), fontStyle: 'italic', fontFamily: 'var(--serif)' }} aria-label="Italic" aria-pressed={s.i} onClick={() => editor.chain().focus().toggleItalic().run()}>I</button>
        <button type="button" style={tool(s.link || linking)} aria-label="Link" aria-pressed={s.link} aria-expanded={linking} onClick={() => { setUrl(s.href); setLinking(!linking); }}>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true"><path d="M6.5 9.5l3-3" /><path d="M7 4.5l1-1a2.8 2.8 0 0 1 4 4l-1 1" /><path d="M9 11.5l-1 1a2.8 2.8 0 0 1-4-4l1-1" /></svg>
        </button>
        <button type="button" style={tool(s.ul)} aria-label="Bulleted list" aria-pressed={s.ul} onClick={() => editor.chain().focus().toggleBulletList().run()}>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true"><path d="M6 4h7M6 8h7M6 12h7" /><circle cx="3" cy="4" r=".6" /><circle cx="3" cy="8" r=".6" /><circle cx="3" cy="12" r=".6" /></svg>
        </button>
        <button type="button" style={{ ...tool(s.ol), fontSize: 12 }} aria-label="Numbered list" aria-pressed={s.ol} onClick={() => editor.chain().focus().toggleOrderedList().run()}>1.</button>
        <button type="button" style={tool(s.quote)} aria-label="Quote" aria-pressed={s.quote} onClick={() => editor.chain().focus().toggleBlockquote().run()}>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true"><path d="M3 6h3v3H4.5L3 11.5zM9 6h3v3h-1.5L9 11.5z" /></svg>
        </button>
        <button type="button" style={tool(s.code)} aria-label="Code block" aria-pressed={s.code} onClick={() => editor.chain().focus().toggleCodeBlock().run()}>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5.5 4.5L2 8l3.5 3.5M10.5 4.5L14 8l-3.5 3.5" /></svg>
        </button>
        <button type="button" style={tool(false)} aria-label="Image with alt text" disabled={busy} onClick={() => file.current?.click()}><Icon name="image" /></button>
        <input ref={file} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => { addImage(e.target.files?.[0]); e.target.value = ''; }} />
      </div>
      {linking && (
        <form className="row card" style={{ gap: 8, padding: 8, flexWrap: 'wrap' }} onSubmit={(e) => { e.preventDefault(); applyLink(); }}>
          <label className="sr-only" htmlFor="link-url">Link address</label>
          <input id="link-url" className="input" style={{ flex: '1 1 260px' }} placeholder="https://…" value={url} autoFocus onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Escape') { setLinking(false); editor.commands.focus(); } }} />
          <button type="submit" className="btn btn-primary btn-sm">{url.trim() ? 'Apply' : 'Remove link'}</button>
          <button type="button" className="btn btn-plain btn-sm" onClick={() => setLinking(false)}>Cancel</button>
        </form>
      )}
      {s.image && (
        <label className="row card" style={{ gap: 8, padding: 8, flexWrap: 'wrap' }}>
          <span className="label">Describe this image for people who can't see it</span>
          <input ref={altRef} className="input" style={{ flex: '1 1 260px' }} value={s.alt} maxLength={300}
            onChange={(e) => editor.chain().updateAttributes('image', { alt: e.target.value }).run()} />
        </label>
      )}
      {busy && <span role="status" className="cap">Uploading image…</span>}
      {err && <span role="alert" className="err">{err}</span>}
    </div>
  );
}
