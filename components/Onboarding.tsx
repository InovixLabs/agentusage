'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api, type MeResponse } from '@/lib/api';
import { GOALS, HANDLE_RULES, handleProblem, normalizeHandle } from '@/lib/community';
import type { ProjectView } from '@/lib/community-api';
import { COUNTRY, handleOf } from '@/lib/data';
import { HandleBox, useHandleCheck } from './HomeClaim';
import { ProjectForm } from './ProjectForm';
import { ProjectsManager } from './ProjectsManager';
import { useMe } from './Shell';
import { safeNext } from './SignIn';
import { Icon } from './ui';

export function CountryOptions() {
  return <>{Object.entries(COUNTRY).sort((a, b) => a[1].localeCompare(b[1])).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</>;
}

const STEPS = ['Name', 'Project', 'Visibility'];
/** A first suggestion from the display name, dropped when it wouldn't be valid (non-Latin names, reserved words). */
const guessHandle = (name: string) => { const g = name ? handleOf(name).slice(0, 30).replace(/-$/, '') : ''; return handleProblem(g) ? '' : g; };
const h1 = { fontSize: 28, lineHeight: '34px', fontWeight: 600, letterSpacing: '-0.01em' } as const;
const lead = { fontSize: 15, lineHeight: '24px', color: 'var(--ink-muted)' } as const;
const footer = { display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingTop: 20, borderTop: '1px solid var(--border)' } as const;
const warn = { color: 'var(--partial)', fontWeight: 500 } as const;
const SWITCH_CSS = `.switch{appearance:none;-webkit-appearance:none;flex:0 0 auto;width:40px;height:24px;margin:0;border-radius:999px;border:1px solid var(--border-control);background:var(--border);position:relative;cursor:pointer}
.switch::after{content:"";position:absolute;top:2px;left:2px;width:18px;height:18px;border-radius:999px;background:#fff;box-shadow:0 1px 2px rgba(17,24,39,.2);transition:left .15s}
.switch:checked{background:var(--accent);border-color:var(--accent)}.switch:checked::after{left:18px}
.switch:disabled{opacity:.55;cursor:not-allowed}.switch:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
@media (prefers-reduced-motion: reduce){.switch::after{transition:none}}`;

export function Onboarding() {
  const { me, setMe } = useMe();
  const router = useRouter();
  const params = useSearchParams();
  const after = safeNext(params.get('next'), ''); // e.g. back to /cli?code=… once setup is done
  const askedHandle = normalizeHandle(params.get('handle') ?? '');
  const [step, setStepState] = useState<number | null>(() => { const s = Number(params.get('step')); return s >= 1 && s <= 3 ? s : null; });
  const u = me?.user;

  useEffect(() => {
    if (me === null) { const qs = params.toString(); router.replace(`/signin?next=${encodeURIComponent(qs ? `/onboarding?${qs}` : '/onboarding')}`); }
  }, [me, params, router]);
  // Start at the first unfinished step: no name yet → 1, no country yet → 3.
  useEffect(() => { if (u && step === null) setStepState(askedHandle || !u.handle ? 1 : !u.country ? 3 : 1); }, [u, step, askedHandle]);

  const go = (n: number) => {
    setStepState(n);
    const q = new URLSearchParams(params);
    q.set('step', String(n)); q.delete('handle');
    router.replace(`/onboarding?${q}`);
  };

  if (!me || step === null) return null;

  return (
    <>
      <div style={{ background: '#fff', borderBottom: '1px solid var(--border)' }}>
        <div className="row" style={{ maxWidth: 1200, margin: '0 auto', padding: '8px 24px', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 15, fontWeight: 600 }}>Set up your portfolio</span>
          <Link className="btn btn-plain btn-sm" href="/">Save and finish later</Link>
        </div>
      </div>
      <div className="col" style={{ padding: '32px 16px 72px', alignItems: 'center', gap: 28 }}>
        <ol aria-label="Setup progress" className="row" style={{ listStyle: 'none', margin: 0, padding: 0, flexWrap: 'wrap', justifyContent: 'center', gap: '8px 20px' }}>
          {STEPS.map((label, i) => {
            const n = i + 1, done = n < step, cur = n === step;
            const mark = (
              <span className="mono" style={{ width: 26, height: 26, borderRadius: 999, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, flex: '0 0 auto',
                background: done ? 'var(--accent)' : cur ? 'var(--accent-soft)' : '#fff', color: done ? '#fff' : cur ? 'var(--accent)' : 'var(--ink-muted)',
                border: `1.5px solid ${done || cur ? 'var(--accent)' : 'var(--border-control)'}` }}>
                {done ? <Icon name="check" size={14} /> : n}
              </span>
            );
            const style = { display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 500, color: cur ? 'var(--ink)' : done ? 'var(--accent)' : 'var(--ink-muted)' } as const;
            return (
              <li key={label} aria-current={cur ? 'step' : undefined}>
                {cur
                  ? <span style={{ ...style, minHeight: 44 }}>{mark}{label}</span>
                  : <button type="button" className="btn btn-plain" onClick={() => go(n)} style={{ ...style, padding: '0 8px' }}>{mark}{label}<span className="sr-only">{done ? ' (done)' : ''}, go to step {n}</span></button>}
              </li>
            );
          })}
        </ol>

        {step === 1 && <StepName me={me} initial={askedHandle || u!.handle || guessHandle(u!.displayName)} onSaved={setMe} onNext={() => go(2)} />}
        {step === 2 && <StepProject handle={u!.handle} onNext={() => go(3)} onBack={() => go(1)} />}
        {step === 3 && <StepVisibility me={me} after={after} onSaved={setMe} onBack={() => go(2)} onNeedName={() => go(1)} />}
      </div>
    </>
  );
}

function StepName({ me, initial, onSaved, onNext }: { me: MeResponse; initial: string; onSaved: (m: MeResponse) => void; onNext: () => void }) {
  const u = me.user;
  const [h, setH] = useState(initial);
  const [goal, setGoal] = useState<string>(u.goal ?? 'showcase');
  const [needName] = useState(!u.displayName);
  const [name, setName] = useState(u.displayName);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { result, checking } = useHandleCheck(h);
  const unchanged = !!u.handle && h === u.handle;
  const ok = unchanged || !!result?.available;
  const shown = ok ? h : 'yourname';

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ok || (needName && !name.trim())) return;
    setBusy(true); setError('');
    try {
      if (!unchanged) await api('/me/handle', 'POST', { handle: h });
      onSaved(await api<MeResponse>('/me', 'PATCH', { goal, ...(needName ? { displayName: name.trim() } : {}) }));
      onNext();
    } catch (err) { setError((err as Error).message); setBusy(false); }
  };

  return (
    <form onSubmit={submit} className="card col" aria-labelledby="t-handle" style={{ width: '100%', maxWidth: 600, padding: 'clamp(20px, 5vw, 32px)', gap: 24 }}>
      <div className="col" style={{ gap: 8 }}>
        <h1 id="t-handle" style={h1}>Claim your name</h1>
        <p style={lead}>It's your address everywhere on Agent Usage. Pick one you'll keep: every link you share points here.</p>
      </div>
      <div className="col" style={{ gap: 8 }}>
        <label htmlFor="handle" className="label">Your name</label>
        <HandleBox id="handle" value={h} onChange={setH} describedBy="handle-status" />
        <div id="handle-status" aria-live="polite" style={{ minHeight: 22, fontSize: 14, lineHeight: '22px' }}>
          {!h && <span className="muted">{HANDLE_RULES}</span>}
          {h && checking && !unchanged && <span className="muted">Checking…</span>}
          {ok && (
            <span className="row" style={{ display: 'inline-flex', gap: 6, color: 'var(--connected)', fontWeight: 500 }}>
              <Icon name="check" />{unchanged ? "This is your name. Keep it or pick another." : "Available. It's yours when you continue."}
            </span>
          )}
          {!unchanged && result?.problem && <span style={warn}>{result.problem}</span>}
          {!unchanged && result && !result.available && !result.problem && (
            <div className="col" style={{ gap: 10 }}>
              <span style={warn}><span className="mono">{h}</span> is taken. {result.suggestions.length ? 'These are free:' : 'Try another.'}</span>
              {result.suggestions.length > 0 && (
                <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
                  {result.suggestions.map((s) => <button key={s} type="button" className="chip mono" onClick={() => setH(s)}>{s}</button>)}
                </div>
              )}
            </div>
          )}
        </div>
        <dl style={{ margin: '4px 0 0', padding: '14px 16px', borderRadius: 10, background: 'var(--bg-subtle)', display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', gap: '6px 16px', fontSize: 14 }}>
          <dt className="muted">Profile</dt><dd className="mono" style={{ margin: 0, overflowWrap: 'anywhere' }}>agentusage.app/u/{shown}</dd>
          <dt className="muted">Portfolio</dt><dd style={{ margin: 0, overflowWrap: 'anywhere' }}><span className="mono">{shown}.agentusage.app</span> <span className="muted">· coming soon</span></dd>
        </dl>
      </div>

      {needName && (
        <div className="field">
          <label htmlFor="display-name" className="label">Display name</label>
          <input id="display-name" className="input full" required maxLength={40} value={name} onChange={(e) => setName(e.target.value)} placeholder="How your name appears on your profile and posts" />
        </div>
      )}

      <fieldset style={{ margin: 0, padding: 0, border: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <legend className="label" style={{ padding: 0, marginBottom: 10 }}>What's this for? <span className="muted" style={{ fontWeight: 400 }}>We'll suggest a template.</span></legend>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
          {Object.entries(GOALS).map(([key, g]) => {
            const on = key === goal;
            return (
              <label key={key} style={{ display: 'flex', gap: 12, alignItems: 'flex-start', padding: '14px 16px', borderRadius: 10, cursor: 'pointer',
                border: `1px solid ${on ? 'var(--accent)' : 'var(--border-control)'}`, background: on ? 'var(--accent-soft)' : '#fff', boxShadow: on ? 'inset 0 0 0 1px var(--accent)' : undefined }}>
                <input type="radio" name="goal" value={key} checked={on} onChange={() => setGoal(key)} style={{ margin: '3px 0 0', width: 16, height: 16, accentColor: 'var(--accent)' }} />
                <span className="col" style={{ gap: 2 }}>
                  <span style={{ fontSize: 14, fontWeight: 600 }}>{g.label}</span>
                  <span className="muted" style={{ fontSize: 13, lineHeight: '19px' }}>{g.desc}</span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {error && <p role="alert" className="err">{error}</p>}
      <div style={footer}>
        <span className="cap">You can change it later, but links you've already shared will stop working.</span>
        <button type="submit" className="btn btn-primary" disabled={busy || !ok || (needName && !name.trim())}>{busy ? 'Saving…' : unchanged ? 'Continue' : 'Claim and continue'}</button>
      </div>
    </form>
  );
}

function StepProject({ handle, onNext, onBack }: { handle: string | null; onNext: () => void; onBack: () => void }) {
  const [list, setList] = useState<ProjectView[] | null>(null);
  useEffect(() => { api<ProjectView[]>('/me/projects').then(setList).catch(() => setList([])); }, []);

  return (
    <section className="card col" aria-labelledby="t-project" style={{ width: '100%', maxWidth: 760, padding: 'clamp(20px, 5vw, 32px)', gap: 24 }}>
      {handle && (
        <div role="status" className="row" style={{ gap: 10, padding: '12px 14px', borderRadius: 10, background: 'var(--connected-soft)', color: 'var(--connected)', fontSize: 14, fontWeight: 500 }}>
          <Icon name="check" /><span><span className="mono">agentusage.app/u/{handle}</span> is yours.</span>
        </div>
      )}
      <div className="col" style={{ gap: 8 }}>
        <h1 id="t-project" style={h1}>{list?.length ? 'Your projects' : 'Add your first project'}</h1>
        <p style={lead}>One is enough to start. Say what it does and who it's for; add more later.</p>
      </div>
      {!list && <p className="muted" role="status">Loading…</p>}
      {list?.length === 0 && <ProjectForm onSaved={onNext} onCancel={onNext} cancelLabel="Skip for now" submitLabel="Continue" />}
      {!!list?.length && (
        <>
          <ProjectsManager />
          <div style={footer}>
            <button type="button" className="btn btn-plain" onClick={onBack}>Back</button>
            <button type="button" className="btn btn-primary" onClick={onNext}>Continue</button>
          </div>
        </>
      )}
    </section>
  );
}

function StepVisibility({ me, after, onSaved, onBack, onNeedName }: {
  me: MeResponse; after: string; onSaved: (m: MeResponse) => void; onBack: () => void; onNeedName: () => void;
}) {
  const router = useRouter();
  const u = me.user;
  // First visit: usage starts private. Coming back: show what's saved.
  const [isPublic, setPublic] = useState(u.country ? u.isPublic : false);
  const [country, setCountry] = useState(u.country ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const finish = async (dest: string) => {
    if (!u.handle) { onNeedName(); return; }
    setBusy(true); setError('');
    try {
      onSaved(await api<MeResponse>('/me', 'PATCH', { isPublic, country }));
      router.push(dest);
    } catch (err) { setError((err as Error).message); setBusy(false); }
  };

  const see: [string, boolean][] = [
    ['Name and handle', true], ['Projects', true], ['Published posts', true],
    ['Reported token totals', isPublic], ['Leaderboard rank', isPublic], ['Country', isPublic],
  ];

  return (
    <form className="col" aria-labelledby="t-activity" onSubmit={(e) => { e.preventDefault(); finish(after || `/u/${u.handle}`); }} style={{ width: '100%', maxWidth: 1040, gap: 24 }}>
      <style href="onb-switch" precedence="default">{SWITCH_CSS}</style>
      <div className="col" style={{ gap: 8 }}>
        <h1 id="t-activity" style={h1}>Choose what's public</h1>
        <p style={{ ...lead, maxWidth: 640 }}>Your name, handle, projects and published posts are public. Your agent usage is public only when you turn it on. You can change this any time.</p>
      </div>
      <div className="row" style={{ flexWrap: 'wrap', alignItems: 'flex-start', gap: 24 }}>
        <div className="card" style={{ flex: '999 1 520px', minWidth: 0, padding: '8px 24px' }}>
          <Group title="Always public">
            <Toggle id="v-name" label="Name and handle" hint="Shown on your profile and with everything you publish." on locked />
            <Toggle id="v-projects" label="Projects" hint="The projects you add, in the order you choose." on locked />
            <Toggle id="v-posts" label="Published posts" hint="Drafts stay private until you publish them." on locked />
          </Group>
          <Group title="Agent activity" badge={me.hasUsage ? undefined : 'Not connected yet'}
            note={me.hasUsage ? 'Everything is labelled "Locally reported" with its period.' : 'Fills in after you connect the CLI. Everything is labelled "Locally reported" with its period.'}>
            <Toggle id="v-usage" label="Show my agent usage" hint="Reported token totals and rank on the leaderboard, and the Usage tab on your profile." on={isPublic} onChange={() => setPublic(!isPublic)} />
          </Group>
          <Group title="Country">
            <div className="field">
              <label htmlFor="country" className="label">Where you're based</label>
              <select id="country" className="select" required value={country} onChange={(e) => setCountry(e.target.value)} style={{ maxWidth: 320 }}>
                <option value="" disabled>Choose a country</option>
                <CountryOptions />
              </select>
              <span className="cap">Self-reported. Used for the country leaderboard, and shown there only when your usage is public.</span>
            </div>
          </Group>
          <p className="cap" style={{ padding: '16px 0', fontSize: 13, lineHeight: '19px' }}>Hiding usage never hides your writing, and publishing a post never makes usage public.</p>
        </div>

        <aside className="card col" aria-labelledby="t-see" style={{ flex: '1 1 300px', padding: 24, gap: 14 }}>
          <h2 id="t-see" style={{ fontSize: 18, lineHeight: '26px', fontWeight: 600 }}>What visitors will see</h2>
          <ul className="col" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {see.map(([label, on]) => (
              <li key={label} className="row" style={{ justifyContent: 'space-between', gap: 12, padding: '9px 0', borderBottom: '1px solid var(--border)', fontSize: 14 }}>
                <span>{label}</span>
                <span style={{ fontWeight: 500, color: on ? 'var(--connected)' : 'var(--ink-muted)' }}>{on ? 'Shown' : 'Hidden'}</span>
              </li>
            ))}
          </ul>
          <span className="cap">Numbers always carry their source and period. You can hide them, not edit them.</span>
        </aside>
      </div>
      {error && <p role="alert" className="err">{error}</p>}
      <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'space-between', gap: 12 }}>
        <button type="button" className="btn btn-plain" onClick={onBack}>Back</button>
        <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
          {!after && (
            <button type="button" className="btn btn-secondary" disabled={busy || !country}
              onClick={(e) => { if (e.currentTarget.form?.reportValidity()) finish('/connect'); }}>Save and connect the CLI</button>
          )}
          <button type="submit" className="btn btn-primary" disabled={busy || !country}>{busy ? 'Saving…' : after ? 'Save and continue' : 'Finish'}</button>
        </div>
      </div>
    </form>
  );
}

function Group({ title, badge, note, children }: { title: string; badge?: string; note?: string; children: React.ReactNode }) {
  return (
    <div className="col" style={{ padding: '20px 0', borderBottom: '1px solid var(--border)', gap: 14 }}>
      <div className="row" style={{ flexWrap: 'wrap', gap: 10 }}>
        <h2 style={{ fontSize: 18, lineHeight: '26px', fontWeight: 600 }}>{title}</h2>
        {badge && <span className="badge b-partial">{badge}</span>}
      </div>
      {note && <p className="cap" style={{ marginTop: -6, fontSize: 13, lineHeight: '19px' }}>{note}</p>}
      {children}
    </div>
  );
}

function Toggle({ id, label, hint, on, locked, onChange }: { id: string; label: string; hint: string; on: boolean; locked?: boolean; onChange?: () => void }) {
  return (
    <div className="row" style={{ justifyContent: 'space-between', gap: 16 }}>
      <label htmlFor={id} className="col" style={{ gap: 2, cursor: locked ? 'default' : 'pointer' }}>
        <span style={{ fontSize: 15, fontWeight: 500 }}>{label}</span>
        <span className="muted" style={{ fontSize: 13, lineHeight: '19px' }}>{hint}</span>
      </label>
      <input id={id} type="checkbox" role="switch" className="switch" checked={on} disabled={locked} readOnly={locked} onChange={onChange} />
    </div>
  );
}
