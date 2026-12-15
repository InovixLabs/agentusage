'use client';
import { useRef, useState } from 'react';
import { api } from '@/lib/api';
import { PROJECT_ROLE, PROJECT_STATUS, PROJECT_TOOLS } from '@/lib/community';
import type { ProjectView } from '@/lib/community-api';

const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const MAX_IMAGE = 5 * 1024 * 1024;
const MAX_TOOLS = 8;

/** Uploads one image to /api/assets and returns its URL. The server re-checks type and size. */
export async function uploadImage(file: File): Promise<string> {
  if (!IMAGE_TYPES.includes(file.type)) throw new Error('Use a PNG, JPEG or WebP image');
  if (file.size > MAX_IMAGE) throw new Error('Images can be up to 5 MB');
  const res = await fetch('/api/assets', { method: 'POST', body: file, headers: { 'content-type': file.type }, credentials: 'same-origin' });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `Upload failed (${res.status})`);
  return data.url;
}

/** Add or edit one project. Saves itself (POST /api/me/projects or PATCH /api/me/projects/:id) and hands back the saved project. */
export function ProjectForm({ initial, onSaved, onCancel, submitLabel, cancelLabel = 'Cancel' }: {
  initial?: ProjectView; onSaved: (p: ProjectView) => void; onCancel?: () => void; submitLabel?: string; cancelLabel?: string;
}) {
  const [f, setF] = useState({
    name: initial?.name ?? '', status: initial?.status ?? 'shipped', summary: initial?.summary ?? '', problem: initial?.problem ?? '',
    role: initial?.role ?? 'solo', tools: initial?.tools ?? [] as string[], liveUrl: initial?.liveUrl ?? '', repoUrl: initial?.repoUrl ?? '',
    shippedAt: initial?.shippedAt ?? '',
  });
  const [shot, setShot] = useState(initial?.screenshot ?? null);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  const toggle = (t: string) => setF({ ...f, tools: f.tools.includes(t) ? f.tools.filter((x) => x !== t) : [...f.tools, t] });
  const id = initial?.id ?? 'new';

  const pick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    e.target.value = '';
    if (!picked) return;
    setUploading(true); setError('');
    try { setShot({ url: await uploadImage(picked), alt: shot?.alt ?? '' }); }
    catch (err) { setError((err as Error).message); } finally { setUploading(false); }
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      const payload = { ...f, shippedAt: f.status === 'shipped' ? f.shippedAt : '', screenshot: shot };
      onSaved(await api<ProjectView>(initial ? `/me/projects/${initial.id}` : '/me/projects', initial ? 'PATCH' : 'POST', payload));
    } catch (err) { setError((err as Error).message); } finally { setBusy(false); }
  };

  const half = { display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 } as const;
  const full = { ...half, gridColumn: '1 / -1' } as const;

  return (
    <form onSubmit={save} className="col" style={{ gap: 24 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))', gap: '16px 20px' }}>
        <div style={half}>
          <label htmlFor={`${id}-name`} className="label">Project name</label>
          <input id={`${id}-name`} className="input full" required maxLength={60} value={f.name} onChange={set('name')} />
        </div>
        <div style={half}>
          <label htmlFor={`${id}-status`} className="label">Status</label>
          <select id={`${id}-status`} className="select full" value={f.status} onChange={set('status')}>
            {Object.entries(PROJECT_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <div style={full}>
          <label htmlFor={`${id}-summary`} className="label">One line about it</label>
          <input id={`${id}-summary`} className="input full" maxLength={140} value={f.summary} onChange={set('summary')} />
        </div>
        <div style={full}>
          <label htmlFor={`${id}-problem`} className="label">What problem does it solve, and for whom?</label>
          <textarea id={`${id}-problem`} className="textarea" rows={3} maxLength={600} value={f.problem} onChange={set('problem')} />
        </div>
        <div style={half}>
          <label htmlFor={`${id}-role`} className="label">Your role</label>
          <select id={`${id}-role`} className="select full" value={f.role} onChange={set('role')}>
            {Object.entries(PROJECT_ROLE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        {f.status === 'shipped' && (
          <div style={half}>
            <label htmlFor={`${id}-shipped`} className="label">Shipped <span className="muted" style={{ fontWeight: 400 }}>(optional)</span></label>
            <input id={`${id}-shipped`} type="month" className="input full" placeholder="2026-09" pattern="\d{4}-\d{2}" value={f.shippedAt} onChange={set('shippedAt')} />
          </div>
        )}
        <fieldset style={{ ...full, margin: 0, padding: 0, border: 0 }}>
          <legend className="label" style={{ padding: 0, marginBottom: 8 }}>Agents and tools you used <span className="muted" style={{ fontWeight: 400 }}>(up to {MAX_TOOLS})</span></legend>
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            {PROJECT_TOOLS.map((t) => {
              const on = f.tools.includes(t);
              return <button key={t} type="button" className="chip" aria-pressed={on} disabled={!on && f.tools.length >= MAX_TOOLS} onClick={() => toggle(t)}>{t}</button>;
            })}
          </div>
        </fieldset>
        <div style={half}>
          <label htmlFor={`${id}-live`} className="label">Live link <span className="muted" style={{ fontWeight: 400 }}>(optional)</span></label>
          <input id={`${id}-live`} className="input full mono" inputMode="url" placeholder="example.com" maxLength={300} value={f.liveUrl} onChange={set('liveUrl')} />
        </div>
        <div style={half}>
          <label htmlFor={`${id}-repo`} className="label">Repository <span className="muted" style={{ fontWeight: 400 }}>(optional)</span></label>
          <input id={`${id}-repo`} className="input full mono" inputMode="url" placeholder="github.com/you/project" maxLength={300} value={f.repoUrl} onChange={set('repoUrl')} />
        </div>

        <div className="col" style={{ ...full, gap: 12, padding: 16, borderRadius: 10, background: 'var(--bg-subtle)' }}>
          <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <div className="label">Screenshot</div>
              <div className="cap">PNG, JPG or WebP, up to 5 MB. Add alt text so everyone can follow.</div>
            </div>
            <div className="row" style={{ gap: 8 }}>
              {shot && <button type="button" className="btn btn-plain btn-sm" onClick={() => setShot(null)}>Remove</button>}
              <button type="button" className="btn btn-secondary btn-sm" disabled={uploading} onClick={() => file.current?.click()}>
                {uploading ? 'Uploading…' : shot ? 'Replace' : 'Add a screenshot'}
              </button>
              <input ref={file} type="file" accept={IMAGE_TYPES.join(',')} onChange={pick} hidden />
            </div>
          </div>
          {shot && (
            <div className="row" style={{ gap: 16, flexWrap: 'wrap', alignItems: 'flex-start' }}>
              <img src={shot.url} alt={shot.alt || 'Screenshot preview'} style={{ width: 160, maxWidth: '100%', aspectRatio: '4 / 3', objectFit: 'cover', borderRadius: 8, border: '1px solid var(--border)', background: '#fff' }} />
              <div className="field grow" style={{ flexBasis: 220 }}>
                <label htmlFor={`${id}-alt`} className="label">Describe the screenshot</label>
                <input id={`${id}-alt`} className="input full" required maxLength={200} placeholder="The dashboard listing this week's matched payments" value={shot.alt} onChange={(e) => setShot({ ...shot, alt: e.target.value })} />
              </div>
            </div>
          )}
        </div>
      </div>

      {error && <p role="alert" className="err">{error}</p>}
      <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'flex-end', gap: 8 }}>
        {onCancel && <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={busy}>{cancelLabel}</button>}
        <button type="submit" className="btn btn-primary" disabled={busy || uploading}>{busy ? 'Saving…' : submitLabel ?? (initial ? 'Save changes' : 'Add project')}</button>
      </div>
    </form>
  );
}
