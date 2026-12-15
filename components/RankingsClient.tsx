'use client';
// Interactive parts of Rankings: voting on a row, the monthly ballot, and adding a model or tool.
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { CATEGORIES, type Category } from '@/lib/rankings';
import { useMe } from './Shell';
import { Icon } from './ui';

/** Where someone who can't vote yet should go first, or null when they can vote. */
function gate(me: ReturnType<typeof useMe>['me'], here: string) {
  if (me === null) return `/signin?next=${encodeURIComponent(here)}`;
  if (me && !me.user.handle) return `/onboarding?next=${encodeURIComponent(here)}`;
  return null;
}

export function VoteButton({ category, entryId, name, votes, voted }: { category: Category; entryId: string; name: string; votes: number; voted: boolean }) {
  const { me } = useMe();
  const router = useRouter();
  const here = usePathname();
  const [state, setState] = useState({ votes, voted });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => setState({ votes, voted }), [votes, voted]);

  const toggle = async () => {
    const go = gate(me, here);
    if (go) { router.push(go); return; }
    const next = !state.voted;
    setBusy(true); setError('');
    setState({ votes: state.votes + (next ? 1 : -1), voted: next });
    try {
      if (next) await api('/rankings/votes', 'PUT', { category, entryId });
      else await api(`/rankings/votes/${category}`, 'DELETE');
      router.refresh(); // one vote per category: a new pick moves it off the old row
    } catch (e) {
      setState({ votes, voted });
      setError((e as Error).message);
    } finally { setBusy(false); }
  };

  return (
    <span className="col" style={{ alignItems: 'flex-end', gap: 4 }}>
      <button type="button" className="chip" aria-pressed={state.voted} disabled={busy} onClick={toggle} style={{ minWidth: 84, justifyContent: 'center' }}
        aria-label={`${state.voted ? 'Remove your vote for' : 'Vote for'} ${name} as ${CATEGORIES[category].title}`}>
        <Icon name="up" size={14} /><span className="mono">{state.votes.toLocaleString('en-US')}</span>
      </button>
      {error && <span role="alert" className="cap" style={{ color: 'var(--danger)', maxWidth: 200, textAlign: 'right' }}>{error}</span>}
    </span>
  );
}

type BallotItem = { id: string; name: string; meta: string; usesIt: boolean; tokens: number };
type BallotResponse = { ballot: Record<Category, BallotItem[]>; month: string; votes: Partial<Record<Category, { entryId: string; note: string }>> };
const ORDER: Category[] = ['paid', 'open', 'value', 'tool'];
const PLACEHOLDER: Record<Category, string> = {
  paid: 'Holds a big refactor in its head', open: 'Close to the paid ones for far less',
  value: 'Good enough for tests and small fixes', tool: 'Plan mode and subagents',
};

export function VoteForm({ focus }: { focus: Category | null }) {
  const { me } = useMe();
  const router = useRouter();
  const [data, setData] = useState<BallotResponse | null>(null);
  const [picks, setPicks] = useState<Partial<Record<Category, { entryId: string; note: string }>>>({});
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<'idle' | 'saved'>('idle');
  const [error, setError] = useState('');
  const [showAll, setShowAll] = useState<Partial<Record<Category, boolean>>>({});

  useEffect(() => {
    const go = gate(me, '/rankings/vote');
    if (go) { router.replace(go); return; }
    if (me) api<BallotResponse>('/rankings/ballot').then((d) => { setData(d); setPicks(d.votes); }).catch((e) => setError(e.message));
  }, [me, router]);

  if (!data) return error ? <p role="alert" className="err">{error}</p> : null;
  const monthName = new Date(`${data.month}-01T00:00:00Z`).toLocaleString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const changed = ORDER.filter((c) => (picks[c]?.entryId ?? '') !== (data.votes[c]?.entryId ?? '') || (picks[c]?.note ?? '') !== (data.votes[c]?.note ?? ''));
  const count = ORDER.filter((c) => picks[c]?.entryId).length;

  const save = async () => {
    setBusy(true); setError('');
    try {
      let res: BallotResponse['votes'] = data.votes;
      for (const c of changed) {
        const p = picks[c];
        res = (p?.entryId
          ? await api<{ votes: BallotResponse['votes'] }>('/rankings/votes', 'PUT', { category: c, entryId: p.entryId, note: p.note })
          : await api<{ votes: BallotResponse['votes'] }>(`/rankings/votes/${c}`, 'DELETE')).votes;
      }
      setData({ ...data, votes: res });
      setPicks(res);
      setStatus('saved');
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  const pick = (c: Category, entryId: string | null) => {
    setStatus('idle');
    setPicks({ ...picks, [c]: entryId ? { entryId, note: picks[c]?.entryId === entryId ? picks[c]!.note : '' } : undefined });
  };

  return (
    <div className="col" style={{ gap: 24 }}>
      <div className="col" style={{ gap: 8, maxWidth: 720 }}>
        <span className="cap mono">{monthName} · votes close at the end of the month, UTC</span>
        <h1 className="title">Cast your votes</h1>
        <p className="muted" style={{ fontSize: 15, lineHeight: '24px' }}>Pick the one you'd recommend to a friend in each category. Skip any you haven't tried. Your picks are public, and you can change them until the month ends.</p>
      </div>

      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', alignItems: 'start' }}>
        {ORDER.map((c) => {
          const items = data.ballot[c];
          const cur = picks[c]?.entryId ?? '';
          const visible = showAll[c] || items.length <= 7 ? items : items.filter((it, i) => i < 6 || it.id === cur);
          return (
            <fieldset key={c} className="card col" id={c} style={{ margin: 0, padding: 22, gap: 14, minWidth: 0, outline: focus === c ? '2px solid var(--accent)' : undefined }}>
              <legend className="row" style={{ padding: 0, float: 'left', width: '100%', justifyContent: 'space-between', gap: 12 }}>
                <span style={{ fontSize: 18, lineHeight: '26px', fontWeight: 600 }}>{CATEGORIES[c].title}</span>
                <span className="cap">{cur ? 'Your pick' : 'Not voted'}</span>
              </legend>
              <span className="muted" style={{ fontSize: 13, lineHeight: '19px' }}>{CATEGORIES[c].desc}</span>
              <div className="col" style={{ gap: 8 }}>
                {visible.map((it) => (
                  <label key={it.id} className="row" style={{ gap: 12, minHeight: 52, padding: '8px 14px', borderRadius: 10, cursor: 'pointer', border: `1px solid ${cur === it.id ? 'var(--accent)' : 'var(--border)'}`, background: cur === it.id ? 'var(--accent-soft)' : '#fff' }}>
                    <input type="radio" name={c} checked={cur === it.id} onChange={() => pick(c, it.id)} style={{ width: 18, height: 18, margin: 0, accentColor: 'var(--accent)' }} />
                    <span className="col grow" style={{ gap: 2, minWidth: 0 }}>
                      <span style={{ fontSize: 14, fontWeight: 500 }}>{it.name}</span>
                      <span className="cap">{it.meta}</span>
                    </span>
                    {it.usesIt && <span className="badge b-connected"><Icon name="check" size={12} />You use it</span>}
                  </label>
                ))}
                {!showAll[c] && items.length > 7 && (
                  <button type="button" className="btn btn-plain btn-sm" style={{ alignSelf: 'flex-start' }} onClick={() => setShowAll({ ...showAll, [c]: true })}>
                    Show all {items.length}
                  </button>
                )}
              </div>
              {cur && (
                <label className="field">
                  <span className="label">Why? <span style={{ fontWeight: 400, color: 'var(--ink-muted)' }}>(optional, shown on its page)</span></span>
                  <input className="input full" maxLength={140} placeholder={PLACEHOLDER[c]} value={picks[c]?.note ?? ''}
                    onChange={(e) => { setStatus('idle'); setPicks({ ...picks, [c]: { entryId: cur, note: e.target.value } }); }} />
                </label>
              )}
              <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-secondary btn-sm" disabled={!cur} onClick={() => pick(c, null)}>Skip this category</button>
                <Link className="btn btn-plain btn-sm" href={`/rankings/add${c === 'tool' ? '?kind=tool' : ''}`}><Icon name="plus" size={14} />Missing one? Add it</Link>
              </div>
            </fieldset>
          );
        })}
      </div>

      <div className="card row" style={{ padding: '18px 22px', flexWrap: 'wrap', justifyContent: 'space-between', gap: '12px 24px', position: 'sticky', bottom: 16 }}>
        <span role="status" style={{ fontSize: 14, color: status === 'saved' ? 'var(--connected)' : 'var(--ink-muted)' }}>
          {status === 'saved' ? `Saved. Your votes count for ${monthName}.` : changed.length ? `${count} of 4 categories picked. Nothing changes until you save.` : `${count} of 4 categories picked.`}
        </span>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <Link className="btn btn-secondary" href="/rankings">Back to Rankings</Link>
          <button type="button" className="btn btn-primary" onClick={save} disabled={busy || !changed.length}>{busy ? 'Saving…' : 'Save my votes'}</button>
        </div>
      </div>
      {error && <p role="alert" className="err">{error}</p>}
      <p className="cap" style={{ fontSize: 13, lineHeight: '19px' }}>One vote per category per account. Votes are never weighted by tokens, plan or verification. "You use it" appears when your reported usage this month includes that model or tool.</p>
    </div>
  );
}

export function AddEntryForm({ initialKind }: { initialKind: 'model' | 'tool' }) {
  const { me } = useMe();
  const router = useRouter();
  const [kind, setKind] = useState(initialKind);
  const [f, setF] = useState({ name: '', maker: '', weights: 'proprietary', toolKind: 'cli', openSource: false, link: '', priceIn: '', priceOut: '' });
  const [dupe, setDupe] = useState<{ id: string; name: string; addedBy: string | null } | null>(null);
  const [checked, setChecked] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState<{ id: string; name: string } | null>(null);
  const here = `/rankings/add${kind === 'tool' ? '?kind=tool' : ''}`;

  useEffect(() => { const go = gate(me, here); if (go) router.replace(go); }, [me, router, here]);
  useEffect(() => {
    const name = f.name.trim();
    if (name.length < 2) { setDupe(null); setChecked(''); return; }
    const t = setTimeout(() => {
      api<{ duplicate: typeof dupe }>(`/rankings/entries/check?kind=${kind}&name=${encodeURIComponent(name)}`)
        .then((r) => { setDupe(r.duplicate); setChecked(name); }).catch(() => {});
    }, 300);
    return () => clearTimeout(t);
  }, [f.name, kind]);

  if (!me?.user.handle) return null;
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const isModel = kind === 'model';
  const listedIn = isModel ? `${f.weights === 'open' ? 'Best open source' : 'Best paid'} and Best value` : 'Best coding tool';
  const canAdd = !dupe && f.name.trim().length >= 2 && !!f.maker.trim() && /^https:\/\/\S+\.\S+/.test(f.link.trim()) && !busy;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError('');
    try { setDone(await api<{ id: string; name: string }>('/rankings/entries', 'POST', { kind, ...f })); }
    catch (err) { setError((err as Error).message); } finally { setBusy(false); }
  };
  const initial = (f.name.trim()[0] ?? '?').toUpperCase();

  return (
    <div className="row" style={{ flexWrap: 'wrap', gap: 32, alignItems: 'flex-start' }}>
      {done ? (
        <div className="card col" style={{ flex: '1 1 560px', minWidth: 0, padding: 28, gap: 16 }}>
          <span aria-hidden="true" style={{ width: 40, height: 40, borderRadius: 999, background: 'var(--connected-soft)', color: 'var(--connected)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name="check" size={20} /></span>
          <h1 style={{ fontSize: 24, lineHeight: '30px', fontWeight: 600 }}>{done.name} is on the ballot</h1>
          <p className="muted" style={{ fontSize: 15, lineHeight: '24px' }}>It's in {listedIn} now, marked New, with "Added by @{me.user.handle}". Usage share fills in once the companion reports people running it.</p>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <Link className="btn btn-primary" href={`/rankings/vote#${isModel ? (f.weights === 'open' ? 'open' : 'paid') : 'tool'}`}>Vote for it</Link>
            <Link className="btn btn-secondary" href={`/rankings/${done.id}`}>See its page</Link>
            <button type="button" className="btn btn-secondary" onClick={() => { setDone(null); setF({ ...f, name: '', link: '', priceIn: '', priceOut: '' }); }}>Add another</button>
          </div>
        </div>
      ) : (
        <form className="card col" onSubmit={submit} style={{ flex: '1 1 560px', minWidth: 0, padding: 28, gap: 22 }}>
          <div className="col" style={{ gap: 8 }}>
            <h1 className="title">Add to the ballot</h1>
            <p className="muted" style={{ fontSize: 15, lineHeight: '24px' }}>New model or tool out? Add it so people can vote. It goes live right away with your name on it.</p>
          </div>
          <div className="seg" role="group" aria-label="What are you adding" style={{ alignSelf: 'flex-start' }}>
            <button type="button" aria-pressed={isModel} onClick={() => setKind('model')}>A model</button>
            <button type="button" aria-pressed={!isModel} onClick={() => setKind('tool')}>A coding tool</button>
          </div>
          <label className="field">
            <span className="label">Name</span>
            <input className="input full" value={f.name} onChange={set('name')} placeholder={isModel ? 'Gemini 4 Argon' : 'Amp'} maxLength={60} autoComplete="off" required />
            {dupe && (
              <span role="status" className="row" style={{ flexWrap: 'wrap', gap: '8px 12px', padding: '10px 12px', borderRadius: 10, background: 'var(--partial-soft)', fontSize: 14 }}>
                <span><strong style={{ color: 'var(--partial)' }}>Already on the ballot:</strong> {dupe.name}{dupe.addedBy ? `, added by @${dupe.addedBy}` : ''}.</span>
                <Link href={`/rankings/${dupe.id}`} style={{ fontWeight: 500 }}>Vote for it instead</Link>
              </span>
            )}
            {!dupe && checked && checked === f.name.trim() && <span role="status" className="ok" style={{ fontSize: 13 }}>Not on the ballot yet.</span>}
          </label>
          <label className="field">
            <span className="label">Made by</span>
            <input className="input full" value={f.maker} onChange={set('maker')} placeholder={isModel ? 'Google, OpenAI, Alibaba…' : 'Sourcegraph'} maxLength={40} required />
          </label>
          {isModel ? (
            <fieldset className="col" style={{ margin: 0, padding: 0, border: 0, gap: 8 }}>
              <legend className="label" style={{ padding: 0, marginBottom: 8 }}>Weights</legend>
              <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
                {([['proprietary', 'Proprietary', 'Listed in Best paid'], ['open', 'Open weights', 'Listed in Best open source']] as const).map(([v, label, hint]) => (
                  <label key={v} className="row" style={{ flex: '1 1 220px', gap: 10, alignItems: 'flex-start', padding: '12px 14px', borderRadius: 10, cursor: 'pointer', border: `1px solid ${f.weights === v ? 'var(--accent)' : 'var(--border)'}`, background: f.weights === v ? 'var(--accent-soft)' : '#fff' }}>
                    <input type="radio" name="weights" checked={f.weights === v} onChange={() => setF({ ...f, weights: v })} style={{ margin: '3px 0 0', width: 16, height: 16, accentColor: 'var(--accent)' }} />
                    <span className="col" style={{ gap: 2 }}><span style={{ fontSize: 14, fontWeight: 500 }}>{label}</span><span className="cap">{hint}</span></span>
                  </label>
                ))}
              </div>
            </fieldset>
          ) : (
            <div className="row" style={{ flexWrap: 'wrap', gap: 16 }}>
              <label className="field" style={{ flex: '1 1 200px' }}>
                <span className="label">Kind</span>
                <select className="select full" value={f.toolKind} onChange={(e) => setF({ ...f, toolKind: e.target.value })}>
                  <option value="cli">CLI</option><option value="editor">Editor</option><option value="router">Router</option>
                </select>
              </label>
              <label className="row" style={{ gap: 10, alignSelf: 'flex-end', minHeight: 44, cursor: 'pointer', fontSize: 14 }}>
                <input type="checkbox" className="check" checked={f.openSource} onChange={set('openSource')} />Open source
              </label>
            </div>
          )}
          <label className="field">
            <span className="label">Official link</span>
            <input className="input full" type="url" value={f.link} onChange={set('link')} placeholder="https://" maxLength={300} required />
            <span className="cap" style={{ fontSize: 13 }}>The maker's announcement or docs page, so others can check it's real.</span>
          </label>
          {isModel && (
            <div className="col" style={{ gap: 6 }}>
              <span className="label">Price per 1M tokens <span style={{ fontWeight: 400, color: 'var(--ink-muted)' }}>(optional, shown in Best value)</span></span>
              <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
                <label className="row" style={{ flex: '1 1 160px', gap: 8, fontSize: 13, color: 'var(--ink-muted)' }}>Input <input className="input mono grow" inputMode="decimal" value={f.priceIn} onChange={set('priceIn')} placeholder="$0.00" /></label>
                <label className="row" style={{ flex: '1 1 160px', gap: 8, fontSize: 13, color: 'var(--ink-muted)' }}>Output <input className="input mono grow" inputMode="decimal" value={f.priceOut} onChange={set('priceOut')} placeholder="$0.00" /></label>
              </div>
            </div>
          )}
          {error && <p role="alert" className="err">{error}</p>}
          <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'flex-end', gap: 8, paddingTop: 18, borderTop: '1px solid var(--border)' }}>
            <Link className="btn btn-secondary" href={isModel ? '/rankings' : '/rankings/tools'}>Cancel</Link>
            <button type="submit" className="btn btn-primary" disabled={!canAdd}>{busy ? 'Adding…' : 'Add to the ballot'}</button>
          </div>
        </form>
      )}

      <aside className="col" style={{ flex: '1 1 320px', minWidth: 0, gap: 16 }}>
        <span className="label" style={{ color: 'var(--ink-muted)' }}>How it shows in the rankings</span>
        <div className="card row" style={{ padding: 16, gap: 12 }}>
          <span aria-hidden="true" style={{ flex: '0 0 auto', width: 36, height: 36, borderRadius: 10, background: 'var(--accent-soft)', color: 'var(--accent-hover)', fontSize: 13, fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{initial}</span>
          <div className="col grow" style={{ minWidth: 0, gap: 3 }}>
            <span className="row" style={{ flexWrap: 'wrap', gap: 8 }}><span style={{ fontWeight: 600 }}>{f.name.trim() || (isModel ? 'Model name' : 'Tool name')}</span><span className="badge b-accent">New</span></span>
            <span className="row cap" style={{ flexWrap: 'wrap', gap: 6 }}>
              <span>{f.maker.trim() || 'Maker'}</span>
              <span className={`badge ${isModel && f.weights === 'open' ? 'b-connected' : 'b-neutral'}`}>{isModel ? (f.weights === 'open' ? 'Open weights' : 'Proprietary') : f.openSource ? 'Open source' : f.toolKind === 'editor' ? 'Editor' : f.toolKind === 'router' ? 'Router' : 'CLI'}</span>
            </span>
            <span className="cap">Added by @{me.user.handle} · just now</span>
          </div>
          <span className="mono cap" style={{ fontSize: 13 }}>0 votes</span>
        </div>
        <div className="card col" style={{ padding: '18px 20px', gap: 10 }}>
          <span style={{ fontSize: 15, fontWeight: 600 }}>Keeping the ballot clean</span>
          <ul className="muted" style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 6, fontSize: 14, lineHeight: '21px' }}>
            <li>Your name stays on it as the person who added it.</li>
            <li>Names that match one already listed are stopped here.</li>
            <li>Anyone can report a fake or duplicate. Moderators merge duplicates.</li>
            <li>Up to 3 additions a day per account.</li>
          </ul>
        </div>
      </aside>
    </div>
  );
}

export function ReportEntry({ id, name }: { id: string; name: string }) {
  const { me } = useMe();
  const router = useRouter();
  const [sent, setSent] = useState<'' | 'sent' | 'error'>('');
  const report = async (reason: string) => {
    if (!me) { router.push(`/signin?next=/rankings/${id}`); return; }
    try { await api('/community/reports', 'POST', { targetType: 'entry', targetId: id, reason }); setSent('sent'); } catch { setSent('error'); }
  };
  if (sent === 'sent') return <span role="status" className="cap">Thanks. A moderator will look at {name}.</span>;
  return (
    <span className="row cap" style={{ gap: 8, flexWrap: 'wrap' }}>
      Fake or duplicate?
      <button type="button" className="btn btn-plain btn-sm" onClick={() => report('spam')}><Icon name="flag" size={14} />Report it</button>
      {sent === 'error' && <span role="alert" className="err">Couldn't send the report. Try again.</span>}
    </span>
  );
}
