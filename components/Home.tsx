'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api, type MeResponse } from '@/lib/api';
import { avatarColor, shortDate } from '@/lib/community';
import type { PostCard } from '@/lib/community-api';
import { compact, fmt, type Row } from '@/lib/data';
import { modelName } from '@/lib/rankings';
import { HomeClaim } from './HomeClaim';
import { PKG, useMe } from './Shell';
import { Avatar } from './ui';

const STEPS = [
  ['01', 'Sign in', 'With Google. Pick your name and country: that is all the leaderboard needs.'],
  ['02', 'Connect your machine', `One command: npx ${PKG} login. It reads token counts from Claude Code, Codex, OpenCode, Pi, Gemini CLI and Muse Code logs, then keeps syncing.`],
  ['03', 'See where you rank', 'By country, tool and model, this month or all time. On by default; hide your usage any time.'],
] as const;

const h2 = { fontSize: 28, lineHeight: '34px', fontWeight: 600, letterSpacing: '-0.01em' } as const;
const lavender = 'color-mix(in srgb, var(--accent) 25%, #fff)';
const LOGIN = `npx ${PKG} login`;

/** Where "Join the leaderboard" goes: sign in, finish onboarding, connect, or straight to the board once usage is in. */
function joinHref(me: MeResponse | null | undefined) {
  if (!me) return '/signin?next=/onboarding';
  if (me.needsOnboarding) return '/onboarding';
  return me.hasUsage ? '/leaderboard' : '/connect';
}

export function Home({ posts }: { posts: PostCard[] }) {
  const { me } = useMe();
  const [top, setTop] = useState<Row[] | null>(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => { api<{ rows: Row[] }>('/leaderboard?period=month').then((r) => setTop(r.rows.slice(0, 5))).catch(() => setTop([])); }, []);
  const join = joinHref(me);
  const onBoard = !!me?.hasUsage;
  const copy = () => navigator.clipboard?.writeText(LOGIN).then(() => setCopied(true), () => {});

  return (
    <div className="page" style={{ maxWidth: 1168, paddingTop: 72, gap: 88 }}>
      <section aria-labelledby="hero-title" className="row" style={{ flexWrap: 'wrap', alignItems: 'flex-start', gap: 48 }}>
        <div className="col" style={{ flex: '1 1 440px', minWidth: 0, gap: 20 }}>
          <span className="label" style={{ color: 'var(--accent)' }}>The leaderboard for AI coding agents</span>
          <h1 id="hero-title" style={{ fontSize: 'clamp(36px, 8vw, 48px)', lineHeight: 1.12, fontWeight: 600, letterSpacing: '-0.02em' }}>See where you rank.</h1>
          <p className="muted" style={{ maxWidth: 520, fontSize: 18, lineHeight: '28px' }}>Connect Claude Code, Codex, Cursor and the other agents you use, and see your token usage ranked against builders worldwide, by country, tool and model.</p>
          <div className="row" style={{ gap: 12, flexWrap: 'wrap', marginTop: 4 }}>
            <Link className="btn btn-primary" href={join} style={{ minHeight: 52, padding: '0 22px', fontSize: 15 }}>{onBoard ? 'See your rank' : 'Join the leaderboard'}</Link>
            <Link className="btn btn-secondary" href="/leaderboard" style={{ minHeight: 52 }}>Browse the leaderboard</Link>
          </div>
          {!onBoard && (
            <div className="col" style={{ gap: 6, maxWidth: 540 }}>
              <span className="cap">Already in a terminal? This signs you in and connects in one go:</span>
              <div className="row" style={{ gap: 10, padding: '10px 12px', borderRadius: 10, background: 'var(--bg-subtle)', border: '1px solid var(--border)' }}>
                <code className="mono" style={{ flex: '1 1 auto', minWidth: 0, fontSize: 14, overflowWrap: 'anywhere' }}>{LOGIN}</code>
                <button type="button" className="btn btn-secondary btn-sm" onClick={copy}>{copied ? 'Copied' : 'Copy'}</button>
                <span role="status" className="sr-only">{copied ? 'Command copied.' : ''}</span>
              </div>
            </div>
          )}
          <p className="cap" style={{ maxWidth: 520 }}>Open source. Your code and conversations stay on your device: only token counts, model names and dates are sent.</p>
        </div>
        <TopFive top={top} />
      </section>

      <section aria-labelledby="how-title" className="col" style={{ gap: 24 }}>
        <h2 id="how-title" style={h2}>On the board in about two minutes</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 20 }}>
          {STEPS.map(([n, title, body]) => (
            <div key={n} className="card col" style={{ padding: 24, gap: 10 }}>
              <span className="mono" style={{ fontSize: 13, color: 'var(--accent)' }}>{n}</span>
              <h3 style={{ margin: 0, fontSize: 18, lineHeight: '26px', fontWeight: 600 }}>{title}</h3>
              <p className="muted" style={{ fontSize: 15, lineHeight: '24px' }}>{body}</p>
            </div>
          ))}
        </div>
      </section>

      {posts.length > 0 && (
        <section aria-labelledby="comm-title" className="row" style={{ flexWrap: 'wrap', alignItems: 'flex-start', gap: 48 }}>
          <div className="col" style={{ flex: '1 1 280px', gap: 12 }}>
            <h2 id="comm-title" style={h2}>How people actually build</h2>
            <p className="muted" style={{ fontSize: 15, lineHeight: '24px' }}>Workflows, questions and lessons from people shipping with agents. Read without an account. Sign in to write, comment or upvote.</p>
            <div style={{ marginTop: 8 }}><Link className="btn btn-secondary" href="/community">Open Community</Link></div>
          </div>
          <div className="col" style={{ flex: '999 1 560px', minWidth: 0 }}>
            {posts.map((p) => (
              <article key={p.id} className="col" style={{ padding: '22px 0', borderBottom: '1px solid var(--border)', gap: 8 }}>
                <div className="row muted" style={{ gap: 8, fontSize: 13, flexWrap: 'wrap' }}>
                  <Avatar user={p.author} size={24} />
                  <span style={{ color: 'var(--ink)', fontWeight: 500 }}>{p.author.displayName}</span>
                  {p.tags[0] && <span>in {p.tags[0]}</span>}
                </div>
                <h3 className="serif" style={{ margin: 0, fontSize: 22, lineHeight: '30px', fontWeight: 600 }}>
                  <Link className="link-quiet" href={p.url}>{p.title}</Link>
                </h3>
                {p.excerpt && <p className="muted lines-2" style={{ fontSize: 15, lineHeight: '24px' }}>{p.excerpt}</p>}
                <div className="cap row" style={{ gap: 14, flexWrap: 'wrap' }}>
                  <span>{shortDate(p.date)}</span>
                  <span className="mono">{p.votes} {p.votes === 1 ? 'upvote' : 'upvotes'}</span>
                  <span className="mono">{p.comments} {p.comments === 1 ? 'comment' : 'comments'}</span>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      <section aria-labelledby="profile-title" className="row" style={{ flexWrap: 'wrap', alignItems: 'flex-start', gap: 48 }}>
        <div className="col" style={{ flex: '1 1 380px', minWidth: 0, gap: 12 }}>
          <h2 id="profile-title" style={h2}>Your profile, too</h2>
          <p className="muted" style={{ fontSize: 15, lineHeight: '24px' }}>Every account gets a public page with your usage next to what you built with it: projects, writing and the tools you use.</p>
          <HomeClaim />
        </div>
        <ExamplePortfolio />
      </section>

      <section className="card col" style={{ padding: '48px 32px', alignItems: 'center', gap: 16, textAlign: 'center' }}>
        <h2 style={h2}>{onBoard ? 'You’re on the board.' : 'Where would you rank?'}</h2>
        <p className="muted" style={{ maxWidth: 560, fontSize: 15, lineHeight: '24px' }}>Free and open source. Counts only, never your code or prompts. Hide your usage any time.</p>
        <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'center', gap: 12, marginTop: 8 }}>
          <Link className="btn btn-primary" href={join}>{onBoard ? 'See your rank' : 'Join the leaderboard'}</Link>
          <Link className="btn btn-secondary" href="/community">Read the community</Link>
        </div>
      </section>
    </div>
  );
}

/** The live top five this month, with each builder's most-used model. */
function TopFive({ top }: { top: Row[] | null }) {
  return (
    <section aria-labelledby="top-title" className="card col" style={{ flex: '1 1 460px', minWidth: 0, padding: 24, gap: 14 }}>
      <div className="row" style={{ justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <h2 id="top-title" style={{ fontSize: 18, lineHeight: '26px', fontWeight: 600 }}>Top builders this month</h2>
        <span className="badge b-neutral">Locally reported · UTC</span>
      </div>
      <div className="scroll-x">
        <table className="tbl">
          <thead><tr><th scope="col">Rank</th><th scope="col">Builder</th><th scope="col" className="hide-sm">Top model</th><th scope="col" className="num">Tokens</th></tr></thead>
          <tbody>
            {top?.map((r) => (
              <tr key={r.rank}>
                <td className="mono" style={{ fontWeight: 500 }}>{r.rank}</td>
                <td style={{ fontWeight: 500 }}>
                  {r.handle ? <Link className="link-quiet" href={`/u/${r.handle}`}>{r.name}</Link> : r.name}
                  <span className="cap" style={{ display: 'block', fontWeight: 400 }}>{r.countryName}{r.isSample ? ' · sample' : ''}</span>
                </td>
                <td className="muted hide-sm" style={{ fontSize: 13 }} title={r.model || undefined}>{r.model ? modelName(r.model) : '—'}</td>
                <td className="num" title={`${fmt(r.tokens)} tokens`}>{compact(r.tokens)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!top && <div aria-busy="true" aria-label="Loading leaderboard" style={{ height: 200, borderRadius: 10, background: 'var(--bg-subtle)' }} />}
      {top?.length === 0 && <p className="muted" style={{ fontSize: 14 }}>No usage reported yet this month. Be the first.</p>}
      <Link href="/leaderboard" style={{ fontSize: 14, fontWeight: 500 }}>See the full leaderboard</Link>
    </section>
  );
}

/** An illustration, not a real account: labelled "Example portfolio" and hidden from screen readers apart from the caption. */
function ExamplePortfolio() {
  return (
    <figure className="col" style={{ flex: '1 1 460px', minWidth: 0, margin: 0, gap: 10 }}>
      <div className="card" aria-hidden="true" style={{ overflow: 'hidden' }}>
        <div className="row" style={{ gap: 12, padding: '10px 14px', background: 'var(--bg-subtle)', borderBottom: '1px solid var(--border)' }}>
          <div className="row" style={{ gap: 6 }}>{[0, 1, 2].map((i) => <span key={i} style={{ width: 10, height: 10, borderRadius: 999, background: 'var(--border)' }} />)}</div>
          <div className="mono" style={{ flex: '1 1 auto', minWidth: 0, padding: '4px 10px', borderRadius: 6, background: '#fff', fontSize: 12, color: 'var(--ink-muted)' }}>kenji.agentusage.app</div>
          <span className="badge b-neutral">Example</span>
        </div>
        <div className="col" style={{ padding: 28, gap: 20 }}>
          <div className="row" style={{ gap: 14 }}>
            <span className="av" style={{ width: 52, height: 52, background: avatarColor('example-kenji') }}>KS</span>
            <div>
              <div style={{ fontSize: 17, fontWeight: 600 }}>Kenji Sato</div>
              <div className="muted" style={{ fontSize: 13 }}>Product engineer · Osaka</div>
            </div>
          </div>
          <div style={{ fontSize: 22, lineHeight: '30px', fontWeight: 600, letterSpacing: '-0.01em' }}>I ship Shopify apps for small brands, with Claude Fable 5.2 doing the heavy lifting.</div>
          <div className="row" style={{ gap: 8 }}>
            <span style={{ padding: '9px 14px', borderRadius: 10, background: 'var(--accent)', color: '#fff', fontSize: 13, fontWeight: 500 }}>Contact me</span>
            <span style={{ padding: '9px 14px', borderRadius: 10, border: '1px solid var(--border-control)', fontSize: 13, fontWeight: 500 }}>View projects</span>
          </div>
          <div className="row" style={{ gap: 16, padding: 16, border: '1px solid var(--border)', borderRadius: 12, alignItems: 'flex-start' }}>
            <div className="col" style={{ width: 112, height: 84, flex: '0 0 auto', borderRadius: 8, background: 'var(--accent-soft)', padding: 12, justifyContent: 'flex-end', gap: 6 }}>
              <span style={{ width: '70%', height: 8, borderRadius: 3, background: 'var(--accent)' }} />
              <span style={{ width: '90%', height: 6, borderRadius: 3, background: lavender }} />
              <span style={{ width: '50%', height: 6, borderRadius: 3, background: lavender }} />
            </div>
            <div className="col" style={{ gap: 6, minWidth: 0 }}>
              <div style={{ fontSize: 15, fontWeight: 600 }}>Returnly</div>
              <div className="muted" style={{ fontSize: 13, lineHeight: '19px' }}>Self-serve returns for Shopify stores. Built and shipped in nine days.</div>
              <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}><span className="tag">Claude Code</span><span className="tag">Claude Fable 5.2</span><span className="tag">Shipped Nov 2026</span></div>
            </div>
          </div>
          <div className="cap row" style={{ justifyContent: 'space-between', gap: 12, paddingTop: 4, borderTop: '1px solid var(--border)', flexWrap: 'wrap' }}>
            <span>Agent activity · last 30 days</span>
            <span className="mono" style={{ color: 'var(--ink)' }}>96.4M reported tokens</span>
          </div>
        </div>
      </div>
      <figcaption className="cap">Example profile. Usage is labelled with its source and period.</figcaption>
    </figure>
  );
}
