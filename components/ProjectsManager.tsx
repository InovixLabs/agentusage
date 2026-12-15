'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import type { ProjectView } from '@/lib/community-api';
import { ProjectForm } from './ProjectForm';
import { Icon } from './ui';

/** The signed-in person's projects: add, edit, delete and reorder. Order is the order the profile shows them in. */
export function ProjectsManager() {
  const [list, setList] = useState<ProjectView[] | null>(null);
  const [editing, setEditing] = useState<string | 'new' | null>(null);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');

  useEffect(() => { api<ProjectView[]>('/me/projects').then(setList).catch((e) => setError(e.message)); }, []);

  const run = async (task: () => Promise<void>, done: string) => {
    setError(''); setStatus('');
    try { await task(); setStatus(done); } catch (e) { setError((e as Error).message); }
  };
  const move = (i: number, by: number) => run(async () => {
    const ids = list!.map((p) => p.id);
    [ids[i], ids[i + by]] = [ids[i + by], ids[i]];
    setList(await api<ProjectView[]>('/me/projects/order', 'POST', { ids }));
  }, `Moved ${list![i].name} ${by < 0 ? 'up' : 'down'}.`);
  const remove = (p: ProjectView) => {
    if (!confirm(`Delete "${p.name}"? This can't be undone.`)) return;
    run(async () => { await api(`/me/projects/${p.id}`, 'DELETE'); setList((l) => l!.filter((x) => x.id !== p.id)); }, `Deleted ${p.name}.`);
  };
  const saved = (p: ProjectView) => {
    setList((l) => (l!.some((x) => x.id === p.id) ? l!.map((x) => (x.id === p.id ? p : x)) : [...l!, p]));
    setEditing(null);
    setStatus(`Saved ${p.name}.`);
  };

  if (!list) return error ? <p role="alert" className="err">{error}</p> : <p className="muted" role="status">Loading projects…</p>;

  return (
    <div className="col" style={{ gap: 16 }}>
      {list.length === 0 && editing !== 'new' && (
        <div className="cta-dashed" style={{ padding: 20, flexWrap: 'wrap' }}>
          <span className="muted" style={{ fontSize: 14 }}>No projects yet. Add what you've built so people can see it on your profile.</span>
        </div>
      )}
      {list.length > 0 && (
        <ol className="col" style={{ listStyle: 'none', margin: 0, padding: 0, gap: 12 }}>
          {list.map((p, i) => (
            <li key={p.id} className="card" style={{ padding: 20 }}>
              {editing === p.id ? (
                <ProjectForm initial={p} onSaved={saved} onCancel={() => setEditing(null)} />
              ) : (
                <div className="row" style={{ gap: 16, alignItems: 'flex-start', flexWrap: 'wrap' }}>
                  {p.screenshot && <img src={p.screenshot.url} alt={p.screenshot.alt} style={{ width: 112, height: 84, objectFit: 'cover', borderRadius: 8, border: '1px solid var(--border)' }} />}
                  <div className="col grow" style={{ gap: 6, minWidth: 200, flexBasis: 240 }}>
                    <span style={{ fontSize: 16, fontWeight: 600 }}>{p.name}</span>
                    {p.summary && <span className="muted" style={{ fontSize: 14, lineHeight: '21px' }}>{p.summary}</span>}
                    <span className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                      <span className="tag">{p.statusLabel}</span>
                      {p.tools.map((t) => <span key={t} className="tag">{t}</span>)}
                    </span>
                  </div>
                  <div className="row" style={{ gap: 4, flexWrap: 'wrap' }}>
                    <button type="button" className="btn btn-plain btn-sm" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${p.name} up`}>
                      <span style={{ display: 'inline-flex', transform: 'rotate(-90deg)' }}><Icon name="arrow" /></span>
                    </button>
                    <button type="button" className="btn btn-plain btn-sm" disabled={i === list.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${p.name} down`}>
                      <span style={{ display: 'inline-flex', transform: 'rotate(90deg)' }}><Icon name="arrow" /></span>
                    </button>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditing(p.id)} aria-label={`Edit ${p.name}`}><Icon name="pencil" />Edit</button>
                    <button type="button" className="btn btn-danger-outline btn-sm" onClick={() => remove(p)} aria-label={`Delete ${p.name}`}>Delete</button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ol>
      )}
      {editing === 'new' ? (
        <div className="card" style={{ padding: 20 }}>
          <ProjectForm onSaved={saved} onCancel={() => setEditing(null)} />
        </div>
      ) : (
        list.length < 30 && <div><button type="button" className="btn btn-secondary" onClick={() => setEditing('new')}><Icon name="plus" />Add a project</button></div>
      )}
      <p role="status" className="ok" style={{ minHeight: 0 }}>{status}</p>
      {error && <p role="alert" className="err">{error}</p>}
    </div>
  );
}
