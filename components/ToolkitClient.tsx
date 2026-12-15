'use client';
// Interactive parts of the Toolkit: upvoting (with an optional reason), copying an install command, adding a tool, reporting.
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { AGENTS, TOOL_CATEGORIES, type ToolCategory } from '@/lib/toolkit';
import { useMe } from './Shell';
import { Icon } from './ui';

/** Where someone who can't vote or add yet should go first, or null when they can. */
function gate(me: ReturnType<typeof useMe>['me'], here: string) {
  if (me === null) return `/signin?next=${encodeURIComponent(here)}`;
  if (me && !me.user.handle) return `/onboarding?next=${encodeURIComponent(here)}`;
  return null;
}

type VoteState = { votes: number; voted: boolean; note: string };

export function ToolVote({ id, name, votes, voted, note = '', big = false }: { id: string; name: string; votes: number; voted: boolean; note?: string; big?: boolean }) {
  const { me } = useMe();
  const router = useRouter();
  const here = usePathname();
  const [s, setS] = useState<VoteState>({ votes, voted, note });
  const [draft, setDraft] = useState(note);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  useEffect(() => { setS({ votes, voted, note }); setDraft(note); }, [votes, voted, note]);

  const send = async (on: boolean, text = '') => {
    const go = gate(me, here);
    if (go) { router.push(go); return; }
    setBusy(true); setError('');
    const before = s;
    if (on !== s.voted) setS({ ...s, votes: s.votes + (on ? 1 : -1), voted: on });
    try {
      const r = await api<VoteState>(`/toolkit/${id}/vote`, on ? 'PUT' : 'DELETE', on ? { note: text } : undefined);
      setS(r); setDraft(r.note);
      if (on && text) setSaved(true);
      router.refresh();
    } catch (e) { setS(before); setError((e as Error).message); } finally { setBusy(false); }
  };

  const label = `${s.voted ? 'Remove your upvote from' : 'Upvote'} ${name}`;
  return (
    <div className="col" style={{ alignItems: big ? 'stretch' : 'center', gap: 8 }}>
      {big ? (
        <button type="button" className={`btn ${s.voted ? 'btn-secondary' : 'btn-primary'}`} aria-pressed={s.voted} aria-label={label} disabled={busy} onClick={() => send(!s.voted, draft)}
          style={s.voted ? { borderColor: 'var(--accent)', background: 'var(--accent-soft)', color: 'var(--accent-hover)' } : undefined}>
          <Icon name="up" />{s.voted ? 'Upvoted' : 'Upvote'}<span className="mono">{s.votes.toLocaleString('en-US')}</span>
        </button>
      ) : (
        <button type="button" aria-pressed={s.voted} aria-label={label} disabled={busy} onClick={() => send(!s.voted)}
          style={{ width: 56, minHeight: 56, borderRadius: 10, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2, cursor: 'pointer', font: 'inherit',
            background: s.voted ? 'var(--accent-soft)' : '#fff', border: `1px solid ${s.voted ? 'var(--accent)' : 'var(--border-control)'}`, color: s.voted ? 'var(--accent-hover)' : 'var(--ink)' }}>
          <Icon name="up" /><span className="mono" style={{ fontSize: 14, fontWeight: 500 }}>{s.votes.toLocaleString('en-US')}</span>
        </button>
      )}
      {big && s.voted && (
        <form className="col" style={{ gap: 6 }} onSubmit={(e) => { e.preventDefault(); setSaved(false); send(true, draft); }}>
          <label className="field">
            <span className="label">Why? <span style={{ fontWeight: 400, color: 'var(--ink-muted)' }}>(optional, shown on this page)</span></span>
            <input className="input full" maxLength={140} value={draft} placeholder="Saved me a day on a big refactor" onChange={(e) => { setSaved(false); setDraft(e.target.value); }} />
          </label>
          <span className="row" style={{ gap: 8 }}>
            <button type="submit" className="btn btn-secondary btn-sm" disabled={busy || draft === s.note}>Save reason</button>
            {saved && <span role="status" className="ok" style={{ fontSize: 13 }}>Saved</span>}
          </span>
        </form>
      )}
      {error && <span role="alert" className="cap" style={{ color: 'var(--danger)', maxWidth: 220 }}>{error}</span>}
    </div>
  );
}

export function CopyButton({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigator.clipboard.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 2000); })}>
      {done ? <><Icon name="check" size={14} />Copied</> : 'Copy'}
    </button>
  );
}

export function ReportTool({ id, name }: { id: string; name: string }) {
  const { me } = useMe();
  const router = useRouter();
  const [sent, setSent] = useState<'' | 'sent' | 'error'>('');
  const report = async () => {
    if (!me) { router.push(`/signin?next=/toolkit/${id}`); return; }
    try { await api('/community/reports', 'POST', { targetType: 'tool', targetId: id, reason: 'spam' }); setSent('sent'); } catch { setSent('error'); }
  };
  if (sent === 'sent') return <span role="status" className="cap">Thanks. A moderator will look at {name}.</span>;
  return (
    <span className="row cap" style={{ gap: 8, flexWrap: 'wrap' }}>
      Spam, broken or a duplicate?
      <button type="button" className="btn btn-plain btn-sm" onClick={report}><Icon name="flag" size={14} />Report it</button>
      {sent === 'error' && <span role="alert" className="err">Couldn't send the report. Try again.</span>}
    </span>
  );
}

type Check = { duplicate: { id: string; name: string; removed: boolean } | null; prefill: { name: string; summary: string; license: string } | null };
const CATS = Object.entries(TOOL_CATEGORIES) as [ToolCategory, (typeof TOOL_CATEGORIES)[ToolCategory]][];

export function AddToolForm({ initialCat }: { initialCat: ToolCategory | null }) {
  const { me } = useMe();
  const router = useRouter();
  const [f, setF] = useState({ link: '', name: '', license: '', summary: '', cat: initialCat ?? '', install: '' });
  const [works, setWorks] = useState<string[]>([]);
  const [check, setCheck] = useState<Check & { link: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState<{ id: string; name: string; catLabel: string } | null>(null);

  useEffect(() => { const go = gate(me, '/toolkit/add'); if (go) router.replace(go); }, [me, router]);
  useEffect(() => {
    const link = f.link.trim();
    if (!/^https:\/\/\S+\.\S+/.test(link)) { setCheck(null); return; }
    const t = setTimeout(() => {
      api<Check>(`/toolkit/check?link=${encodeURIComponent(link)}`).then((r) => {
        setCheck({ ...r, link });
        // Fill only what the person hasn't typed yet.
        if (r.prefill) setF((cur) => ({ ...cur, name: cur.name || r.prefill!.name, summary: cur.summary || r.prefill!.summary, license: cur.license || r.prefill!.license }));
      }).catch(() => {});
    }, 400);
    return () => clearTimeout(t);
  }, [f.link]);

  if (!me?.user.handle) return null;
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  const dupe = check?.link === f.link.trim() ? check.duplicate : null;
  const missing = !/^https:\/\/\S+\.\S+/.test(f.link.trim()) ? 'Add an https link'
    : f.name.trim().length < 2 ? 'Add a name'
    : f.summary.trim().length < 10 ? 'Say what it does in one line'
    : !f.cat ? 'Pick a category'
    : dupe ? 'This link is already listed' : '';
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (missing) return;
    setBusy(true); setError('');
    try { setDone(await api('/toolkit', 'POST', { ...f, works })); }
    catch (err) { setError((err as Error).message); } finally { setBusy(false); }
  };
  const catLabel = f.cat ? TOOL_CATEGORIES[f.cat as ToolCategory].label : 'No category yet';

  if (done) return (
    <div className="card col" style={{ maxWidth: 640, padding: 32, gap: 12 }}>
      <span className="badge b-connected" style={{ alignSelf: 'flex-start' }}><Icon name="check" size={12} />Added</span>
      <h1 className="title">{done.name} is in the Toolkit</h1>
      <p className="muted" style={{ fontSize: 15, lineHeight: '24px' }}>It's listed under {done.catLabel} with your name on it. Share it with people who'd use it, and they can upvote it.</p>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
        <Link className="btn btn-primary" href={`/toolkit/${done.id}`}>View its page</Link>
        <button type="button" className="btn btn-secondary" onClick={() => { setDone(null); setF({ link: '', name: '', license: '', summary: '', cat: '', install: '' }); setWorks([]); setCheck(null); }}>Add another</button>
      </div>
    </div>
  );

  return (
    <div className="col" style={{ gap: 24 }}>
      <div className="col" style={{ gap: 6 }}>
        <h1 className="title">Add a tool</h1>
        <p className="muted" style={{ fontSize: 15, lineHeight: '24px', maxWidth: 680 }}>Something that makes coding agents faster, cheaper or better at the job. It goes live right away, with your name on it.</p>
      </div>
      <div className="row" style={{ flexWrap: 'wrap', gap: 24, alignItems: 'flex-start' }}>
        <form className="card col" onSubmit={submit} style={{ flex: '999 1 560px', minWidth: 0, padding: 24, gap: 24 }}>
          <label className="field">
            <span className="label">Link</span>
            <input className="input full mono" type="url" value={f.link} onChange={set('link')} placeholder="https://github.com/owner/repo" maxLength={300} required style={{ fontSize: 13 }} />
            {dupe && (
              <span role="status" className="row" style={{ flexWrap: 'wrap', justifyContent: 'space-between', gap: 8, padding: '10px 12px', borderRadius: 6, background: 'var(--partial-soft)', fontSize: 13 }}>
                <span><strong style={{ color: 'var(--partial)' }}>{dupe.removed ? 'This link was removed from the Toolkit.' : 'Already in the Toolkit:'}</strong> {dupe.removed ? '' : `${dupe.name}. Upvote it instead.`}</span>
                {!dupe.removed && <Link href={`/toolkit/${dupe.id}`} style={{ fontWeight: 600 }}>Go to {dupe.name}</Link>}
              </span>
            )}
            {!dupe && check?.prefill && check.link === f.link.trim() && <span role="status" className="ok row" style={{ fontSize: 12, gap: 6 }}><Icon name="check" size={14} />Filled in from GitHub. Edit anything below.</span>}
            <span className="cap">A public GitHub repository or the tool's official page, https only.</span>
          </label>
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16 }}>
            <label className="field"><span className="label">Name</span><input className="input full" value={f.name} onChange={set('name')} maxLength={40} required /></label>
            <label className="field"><span className="label">License <span style={{ fontWeight: 400, color: 'var(--ink-muted)' }}>(optional)</span></span><input className="input full" value={f.license} onChange={set('license')} maxLength={40} /></label>
          </div>
          <label className="field">
            <span className="row" style={{ justifyContent: 'space-between', gap: 8 }}>
              <span className="label">What it does, in one line</span>
              <span className="mono cap" style={{ color: f.summary.length > 130 ? 'var(--partial)' : undefined }}>{f.summary.length} / 140</span>
            </span>
            <textarea className="input full" rows={2} value={f.summary} onChange={set('summary')} maxLength={140} required style={{ resize: 'vertical', padding: '10px 12px', lineHeight: '23px' }} />
          </label>
          <fieldset className="col" style={{ margin: 0, padding: 0, border: 0, gap: 10 }}>
            <legend className="label" style={{ padding: 0, marginBottom: 10 }}>Category <span style={{ fontWeight: 400, color: 'var(--ink-muted)' }}>· pick the one it helps most with</span></legend>
            <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 10 }}>
              {CATS.map(([k, c]) => (
                <label key={k} className="row" style={{ gap: 12, alignItems: 'flex-start', minHeight: 64, padding: '12px 14px', borderRadius: 10, cursor: 'pointer', border: `1px solid ${f.cat === k ? 'var(--accent)' : 'var(--border-control)'}`, background: f.cat === k ? 'var(--accent-soft)' : '#fff' }}>
                  <input type="radio" name="cat" checked={f.cat === k} onChange={() => setF({ ...f, cat: k })} style={{ margin: '3px 0 0', width: 16, height: 16, accentColor: 'var(--accent)' }} />
                  <span className="col" style={{ gap: 2 }}><span style={{ fontSize: 14, fontWeight: 600 }}>{c.label}</span><span className="cap">{c.desc}</span></span>
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset className="col" style={{ margin: 0, padding: 0, border: 0, gap: 10 }}>
            <legend className="label" style={{ padding: 0, marginBottom: 10 }}>Works with</legend>
            <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
              {AGENTS.map((a) => {
                const on = works.includes(a);
                return <button key={a} type="button" className="chip" aria-pressed={on} onClick={() => setWorks(on ? works.filter((w) => w !== a) : [...works, a])}>{a}</button>;
              })}
            </div>
          </fieldset>
          <label className="field">
            <span className="label">Install command <span style={{ fontWeight: 400, color: 'var(--ink-muted)' }}>(optional)</span></span>
            <textarea className="input full mono" rows={2} value={f.install} onChange={set('install')} maxLength={500} style={{ resize: 'vertical', padding: '10px 12px', fontSize: 13, lineHeight: '20px', background: 'var(--bg-subtle)' }} />
            <span className="cap">Copy it from the project's README. Shown as text, never run by us.</span>
          </label>
          {error && <p role="alert" className="err">{error}</p>}
          <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'space-between', gap: 12, paddingTop: 16, borderTop: '1px solid var(--border)' }}>
            <span className="cap">{missing || `Goes live right away as "Added by @${me.user.handle}".`}</span>
            <span className="row" style={{ gap: 8 }}>
              <Link className="btn btn-secondary" href="/toolkit">Cancel</Link>
              <button type="submit" className="btn btn-primary" disabled={!!missing || busy}>{busy ? 'Adding…' : 'Add to Toolkit'}</button>
            </span>
          </div>
        </form>
        <aside className="col" style={{ flex: '1 1 320px', minWidth: 0, gap: 16 }}>
          <span className="label" style={{ color: 'var(--ink-muted)' }}>Preview</span>
          <div className="card row" style={{ padding: '18px 20px', gap: 14, alignItems: 'flex-start' }}>
            <span aria-hidden="true" style={{ flex: 'none', width: 44, height: 44, borderRadius: 12, background: 'var(--accent-soft)', color: 'var(--accent-hover)', fontSize: 18, fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{(f.name.trim()[0] ?? '?').toUpperCase()}</span>
            <div className="col grow" style={{ minWidth: 0, gap: 6 }}>
              <span className="row" style={{ flexWrap: 'wrap', gap: 8 }}><span style={{ fontWeight: 600 }}>{f.name.trim() || 'Tool name'}</span><span className="badge b-accent">New</span></span>
              <span className="muted" style={{ fontSize: 14, lineHeight: '21px', overflowWrap: 'anywhere' }}>{f.summary.trim() || 'What it does, in one line.'}</span>
              <span className="row cap" style={{ flexWrap: 'wrap', gap: 8 }}><span className="badge b-neutral">{catLabel}</span>Added by @{me.user.handle}</span>
            </div>
          </div>
          <div className="card col" style={{ padding: 20, gap: 10 }}>
            <span style={{ fontSize: 15, fontWeight: 600 }}>Before you add</span>
            <ul className="muted" style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 6, fontSize: 14, lineHeight: '21px' }}>
              <li>It should help people who build with coding agents.</li>
              <li>One listing per link. If it's already here, upvote it.</li>
              <li>Up to three additions a day.</li>
              <li>Your handle is shown on it. Listings that break the <Link href="/guidelines">guidelines</Link> are removed.</li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
