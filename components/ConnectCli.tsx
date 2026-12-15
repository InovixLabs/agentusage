'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api, type Stats } from '@/lib/api';
import { ago, compact, fmt, PALETTE } from '@/lib/data';
import { PKG, useMe } from './Shell';
import { Icon } from './ui';

const READS = [
  ['Claude Code', '~/.claude/projects'],
  ['Codex', '~/.codex/sessions'],
  ['Pi', '~/.pi/agent/sessions, ~/.omp/agent/sessions'],
  ['OpenCode', '~/.local/share/opencode/opencode.db'],
  ['Muse Code', '~/.local/share/muse/sessions'],
  ['Gemini CLI', '~/.gemini/tmp/*/chats'],
];
const REVIEW_PROMPT = `Review the source of the npm package ${PKG} (bin.js and collect.js; download it with "npm pack ${PKG}"). List every field it sends over the network, confirm it never uploads prompts, responses, file paths, repository names or credentials, and point to the exact lines that build the upload payload.`;
const EXAMPLE_RECORD = `{
  "provider": "claude",
  "model": "claude-fable-5-2",
  "date": "2026-09-29",
  "input_tokens": 18230,
  "cached_input_tokens": 96410,
  "cache_write_tokens": 2104,
  "output_tokens": 4112,
  "requests": 202,
  "max_context": 735256,
  "max_output": 5220,
  "digest": "v1:f41b…d951",
  "ids": ["0032509cffc65a4e", "…"],
  "event_id": "c1f0…9a2e",
  "collector_version": "0.5.0"
}`;
const LOGIN = `npx ${PKG} login`;
const T = PALETTE.dark;
const code = { fontFamily: 'var(--mono)' } as const;

/** The connect page, also the last onboarding step: there `skipHref` adds a way to leave without connecting. */
export function ConnectCli({ skipHref }: { skipHref?: string } = {}) {
  const { me, refresh } = useMe();
  const router = useRouter();
  const [startedAt] = useState(() => new Date().toISOString());
  const [stats, setStats] = useState<Stats | null>(null);
  const [copied, setCopied] = useState<'cmd' | 'prompt' | null>(null);

  const active = me?.devices.filter((d) => !d.revoked) ?? [];
  // A device that synced since this page opened, or one that already has.
  const synced = active.find((d) => d.lastSync && d.lastSync >= startedAt) ?? (me?.hasUsage ? active.find((d) => d.lastSync) : undefined);
  const paired = synced ?? active.find((d) => d.pairedAt >= startedAt);
  const at = synced ? 3 : paired ? 2 : 0;

  useEffect(() => { if (me === null && !skipHref) router.replace('/signin?next=/connect'); }, [me, router, skipHref]);
  const waiting = !!me && !synced;
  useEffect(() => {
    if (!waiting) return;
    const t = setInterval(() => { refresh().catch(() => {}); }, 2000);
    return () => clearInterval(t);
  }, [waiting, refresh]);
  const syncKey = synced ? `${synced.id}@${synced.lastSync}` : '';
  useEffect(() => { if (syncKey) api<Stats>('/me/stats').then(setStats).catch(() => {}); }, [syncKey]);

  const copy = (what: 'cmd' | 'prompt') => navigator.clipboard?.writeText(what === 'cmd' ? LOGIN : REVIEW_PROMPT).then(() => setCopied(what), () => {});

  if (!me) return null;
  const u = me.user;
  const month = stats?.month;
  const top = month?.models.slice(0, 4) ?? [];
  const usagePublic = u.isPublic && !!u.country;
  const terminal = [
    { text: `$ ${LOGIN}`, color: '#fff' },
    { text: 'To connect "your-laptop", open:', color: T.muted },
    { text: '  https://agentusage.app/cli?code=ABCD-EFGH', color: T.key },
    { text: 'and check the page shows this code:  ABCD-EFGH', color: T.muted },
    { text: 'Waiting for approval… approved.', color: T.num },
    { text: `Signed in to ${u.displayName ? `${u.displayName}'s` : 'your'} profile. Uploading your history…`, color: T.text },
    { text: 'Synced 214 daily records to https://agentusage.app', color: T.text },
    { text: '  Claude Code  180 daily records', color: T.text },
    { text: '  Codex        34 daily records', color: T.text },
    { text: 'Keep syncing automatically in the background every 30 minutes? [Y/n] y', color: T.text },
    { text: 'Auto-sync on.', color: T.num },
  ];

  return (
    <div className="page" style={{ maxWidth: 1168, gap: 28, paddingBottom: 72, ...(skipHref ? { width: '100%', padding: 0 } : {}) }}>
      <div className="row wrap-sm" style={{ justifyContent: 'space-between', alignItems: 'flex-end', gap: 16 }}>
        <div className="col" style={{ gap: 8, maxWidth: 720 }}>
          {skipHref && <span className="label" style={{ color: 'var(--accent)' }}>Last step</span>}
          <h1 className="title" style={{ letterSpacing: '-0.01em' }}>Connect your machine to get ranked</h1>
          <p className="muted" style={{ fontSize: 15, lineHeight: '24px' }}>One command links Claude Code, Codex, OpenCode and the other tools on this computer to your profile, then your usage shows up on the leaderboard and keeps syncing every 30 minutes. Your code and conversations stay on your device: only token counts, model names and dates are sent.</p>
        </div>
        {skipHref && !synced && <Link className="btn btn-plain" href={skipHref}>Skip for now</Link>}
      </div>

      <div className="row" style={{ flexWrap: 'wrap', alignItems: 'flex-start', gap: 24 }}>
        <ol className="card" style={{ flex: '1 1 520px', minWidth: 0, listStyle: 'none', margin: 0, padding: '8px 24px' }}>
          <Step n={1} at={at} title="Run this in your terminal">
            <div className="row" style={{ flexWrap: 'wrap', gap: 10, padding: '12px 14px', borderRadius: 6, background: 'var(--bg-subtle)' }}>
              <code className="mono" style={{ flex: '1 1 280px', minWidth: 0, fontSize: 14, overflowWrap: 'anywhere' }}>{LOGIN}</code>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => copy('cmd')}>{copied === 'cmd' ? 'Copied' : 'Copy'}</button>
            </div>
            <span className="cap">
              Needs Node.js 22.13 or newer; <code style={code}>npx</code> fetches it, nothing to install globally.
              Turn auto-sync on or off any time with <code style={code}>npx {PKG} autosync on|off</code>; <code style={code}>npx {PKG} sync</code> uploads right now.
            </span>
            {at === 0 && <div><button type="button" className="btn btn-secondary" onClick={() => refresh().catch(() => {})}>I've run it, check again</button></div>}
            {at === 0 && skipHref && <span className="cap">Not on your coding machine right now? Skip for now and run the command there later: your profile waits for it.</span>}
          </Step>
          <Step n={2} at={at} title="Approve this device">
            {paired
              ? <span className="ok">Approved. {paired.name} is connected.</span>
              : <span className="muted" style={{ fontSize: 14 }}>The command opens this site with a code to check. Approve only if it matches your terminal.</span>}
          </Step>
          <Step n={3} at={at} title="See your usage" last>
            {at < 3 && (
              <span role="status" className="muted" style={{ fontSize: 14 }}>
                {at === 2 ? 'Syncing your history…' : 'Appears here a few seconds after you approve. Waiting for your device…'}
              </span>
            )}
            {synced && (
              <div className="col" style={{ gap: 16 }}>
                <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
                  <span className="badge b-connected"><Icon name="check" size={12} />Connected</span>
                  <span className="cap">Last sync {ago(synced.lastSync)} · Locally reported · UTC</span>
                </div>
                <div className="row" style={{ alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
                  <span className="mono" style={{ fontSize: 32, lineHeight: '38px', fontWeight: 500 }} title={month ? `${fmt(month.total)} tokens` : undefined}>{month ? compact(month.total) : '…'}</span>
                  <span className="muted" style={{ fontSize: 14 }}>reported tokens{stats ? `, ${stats.monthLabel}` : ''}</span>
                </div>
                {top.length > 0 && (
                  <div className="col" style={{ gap: 10 }} aria-label="Top models this month">
                    {top.map(([model, n]) => (
                      <div key={model} style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 140px) minmax(0, 1fr) 64px', alignItems: 'center', gap: 12, fontSize: 14 }}>
                        <span className="mono" style={{ fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={model}>{model}</span>
                        <span aria-hidden="true" style={{ height: 8, borderRadius: 999, background: 'var(--bg-subtle)', overflow: 'hidden' }}>
                          <span style={{ display: 'block', height: '100%', width: `${Math.max(2, Math.round((n / month!.total) * 100))}%`, borderRadius: 999, background: 'var(--accent)' }} />
                        </span>
                        <span className="num" title={`${fmt(n)} tokens`}>{compact(n)}</span>
                      </div>
                    ))}
                  </div>
                )}
                {month && month.total === 0 && <span className="muted" style={{ fontSize: 14 }}>No usage reported yet this month.</span>}
                <p style={{ padding: '12px 14px', borderRadius: 10, background: 'var(--bg-subtle)', fontSize: 14, lineHeight: '21px' }}>
                  {usagePublic
                    ? 'You\'re on the leaderboard: your usage shows there and on the Usage tab of your profile. '
                    : 'Your usage is hidden, so you won\'t appear on the leaderboard. '}
                  <Link href="/dashboard/privacy">{usagePublic ? 'Hide it' : 'Show it'}</Link>
                </p>
                <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
                  <Link className="btn btn-primary" href="/leaderboard">See your rank</Link>
                  <Link className="btn btn-secondary" href="/dashboard/usage">View my usage</Link>
                </div>
              </div>
            )}
          </Step>
        </ol>

        <div className="col" style={{ flex: '1 1 440px', minWidth: 0, gap: 16 }}>
          <figure className="col" style={{ margin: 0, gap: 8 }}>
            <div style={{ borderRadius: 14, background: T.bg, color: T.text, overflow: 'hidden' }}>
              <div className="row" style={{ gap: 6, padding: '10px 14px', borderBottom: `1px solid ${T.rule}` }}>
                {[0, 1, 2].map((i) => <span key={i} aria-hidden="true" style={{ width: 10, height: 10, borderRadius: 999, background: T.dots }} />)}
                <span className="mono" style={{ marginLeft: 8, fontSize: 12, color: T.muted }}>Terminal · example</span>
              </div>
              <pre className="mono" style={{ margin: 0, padding: 18, fontSize: 13, lineHeight: '20px', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                {terminal.map((l, i) => <span key={i} style={{ display: 'block', color: l.color }}>{l.text}</span>)}
              </pre>
            </div>
            <figcaption className="cap">Example output. Your device name, code and numbers will differ.</figcaption>
          </figure>

          <details className="card" style={{ padding: '16px 20px' }}>
            <summary className="label" style={{ cursor: 'pointer' }}>What gets sent <span className="muted" style={{ fontWeight: 400 }}>· an example record</span></summary>
            <pre className="code" style={{ marginTop: 14 }}>{EXAMPLE_RECORD}</pre>
            <p className="cap" style={{ marginTop: 10, fontSize: 13, lineHeight: '19px' }}>
              One record per tool, model and day. Never prompts, responses, code, file paths, repository names or credentials. Run <code style={code}>npx {PKG} preview</code> to see exactly what would be uploaded.
            </p>
          </details>

          <details className="card" style={{ padding: '16px 20px' }}>
            <summary className="label" style={{ cursor: 'pointer' }}>What it reads</summary>
            <div style={{ marginTop: 14, border: '1px solid var(--border)', borderRadius: 10 }}>
              {READS.map(([name, path], i) => (
                <div key={name} className="row wrap-sm" style={{ gap: 12, justifyContent: 'space-between', padding: '10px 16px', borderTop: i ? '1px solid var(--border)' : undefined }}>
                  <span style={{ fontWeight: 600, fontSize: 14 }}>{name}</span>
                  <code style={{ font: '400 12px/18px var(--mono)', color: 'var(--ink-muted)', overflowWrap: 'anywhere' }}>{path}</code>
                </div>
              ))}
            </div>
            <p className="cap" style={{ marginTop: 10 }}>Token counts only, including past sessions still on disk. Tools you don't use are skipped; limit it with <code style={code}>--only claude,codex</code>.</p>
          </details>

          <button type="button" className="btn btn-secondary" onClick={() => copy('prompt')} style={{ justifyContent: 'flex-start', whiteSpace: 'normal', textAlign: 'left' }}>
            {copied === 'prompt' ? 'Prompt copied. Paste it into your coding agent.' : 'Copy prompt to review this collector with your coding agent'}
          </button>
          <span role="status" className="sr-only">{copied === 'prompt' ? 'Prompt copied.' : copied === 'cmd' ? 'Command copied.' : ''}</span>
        </div>
      </div>
    </div>
  );
}

function Step({ n, at, title, last, children }: { n: number; at: number; title: string; last?: boolean; children: React.ReactNode }) {
  const done = at >= n, cur = !done && at >= n - 1;
  return (
    <li className="row" aria-current={cur ? 'step' : undefined} style={{ padding: '20px 0', borderBottom: last ? undefined : '1px solid var(--border)', gap: 16, alignItems: 'flex-start' }}>
      <span className="mono" style={{ flex: '0 0 auto', width: 28, height: 28, borderRadius: 999, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12,
        background: done ? 'var(--accent)' : cur ? 'var(--accent-soft)' : '#fff', color: done ? '#fff' : cur ? 'var(--accent)' : 'var(--ink-muted)',
        border: `1.5px solid ${done || cur ? 'var(--accent)' : 'var(--border-control)'}` }}>
        {done ? <Icon name="check" size={14} /> : n}
        {done && <span className="sr-only">Done:</span>}
      </span>
      <div className="col" style={{ flex: '1 1 auto', minWidth: 0, gap: 12 }}>
        <h2 style={{ fontSize: 18, lineHeight: '26px', fontWeight: 600 }}>{title}</h2>
        {children}
      </div>
    </li>
  );
}
