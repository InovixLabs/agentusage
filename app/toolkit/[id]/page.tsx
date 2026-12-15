import type { Metadata } from 'next';
import { headers } from 'next/headers';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { CopyButton, ReportTool, ToolVote } from '@/components/ToolkitClient';
import { Avatar, Icon } from '@/components/ui';
import { sessionProfile } from '@/lib/http';
import { TOOL_MARK } from '@/lib/toolkit';
import { toolPage } from '@/lib/toolkit-api';

export const dynamic = 'force-dynamic';

const load = cache(async (id: string) => {
  const viewer = await sessionProfile({ headers: await headers() });
  return toolPage(id, viewer?._id);
});

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const page = await load((await params).id);
  if (!page) return { title: 'Not found · Agent Usage' };
  return {
    title: `${page.tool.name} · Toolkit · Agent Usage`,
    description: page.tool.summary,
    alternates: { canonical: `/toolkit/${page.tool.id}` },
  };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const page = await load((await params).id);
  if (!page) notFound();
  const t = page.tool;
  const [bg, fg] = TOOL_MARK[t.cat];

  return (
    <div className="page" style={{ maxWidth: 1168, gap: 24 }}>
      <Link href="/toolkit" className="row" style={{ gap: 6, fontSize: 14, fontWeight: 500, alignSelf: 'flex-start' }}><Icon name="back" />Toolkit</Link>

      <div className="row" style={{ flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: 20 }}>
        <div className="row" style={{ gap: 16, alignItems: 'flex-start', flex: '1 1 520px', minWidth: 0 }}>
          <span aria-hidden="true" style={{ flex: 'none', width: 64, height: 64, borderRadius: 16, background: bg, color: fg, fontSize: 26, fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{t.name[0].toUpperCase()}</span>
          <div className="col" style={{ gap: 8, minWidth: 0 }}>
            <h1 className="title" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>{t.name}{t.isNew && <span className="badge b-accent">New</span>}</h1>
            <p className="muted" style={{ fontSize: 16, lineHeight: '25px', overflowWrap: 'anywhere' }}>{t.summary}</p>
            <div className="row" style={{ flexWrap: 'wrap', gap: 8, fontSize: 13 }}>
              <Link href={`/toolkit?cat=${t.cat}`} className="badge b-neutral" style={{ textDecoration: 'none' }}>{t.catLabel}</Link>
              {t.license && <span className="badge" style={{ border: '1px solid var(--border)', color: 'var(--ink-muted)' }}>{t.license}</span>}
              <a href={t.link} target="_blank" rel="noopener nofollow" className="row mono" style={{ gap: 4, fontSize: 12, overflowWrap: 'anywhere' }}>{t.link.replace(/^https:\/\/(www\.)?/, '')}<Icon name="external" size={14} /></a>
            </div>
            <span className="cap">
              {t.addedBy ? <>Added by <Link href={`/u/${t.addedBy.handle}`}>@{t.addedBy.handle}</Link> on </> : 'Added on '}
              {new Date(t.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })}
            </span>
          </div>
        </div>
        <div className="row" style={{ gap: 10, alignItems: 'flex-start', flexWrap: 'wrap' }}>
          <a className="btn btn-secondary" href={t.link} target="_blank" rel="noopener nofollow">{t.repo ? 'Open repository' : 'Visit site'}</a>
          <div style={{ width: 260, maxWidth: '100%' }}><ToolVote id={t.id} name={t.name} votes={t.votes} voted={t.voted} note={page.myNote} big /></div>
        </div>
      </div>

      <div className="row" style={{ flexWrap: 'wrap', gap: 24, alignItems: 'flex-start' }}>
        <div className="col" style={{ flex: '999 1 560px', minWidth: 0, gap: 24 }}>
          {t.install && (
            <section className="card col" aria-labelledby="install-h" style={{ padding: 24, gap: 12 }}>
              <div className="row" style={{ justifyContent: 'space-between', gap: 12 }}>
                <h2 id="install-h" style={{ fontSize: 18, lineHeight: '26px', fontWeight: 600 }}>Install</h2>
                <CopyButton text={t.install} />
              </div>
              <pre className="mono" style={{ margin: 0, padding: '14px 16px', background: 'var(--bg-subtle)', borderRadius: 6, fontSize: 13, lineHeight: '20px', overflowX: 'auto' }}>{t.install}</pre>
              <span className="cap">{t.addedBy ? `Added by @${t.addedBy.handle}` : 'From the project'}. Read what a tool does before you run it.</span>
            </section>
          )}
          {t.works.length > 0 && (
            <section className="card col" aria-labelledby="works-h" style={{ padding: 24, gap: 12 }}>
              <h2 id="works-h" style={{ fontSize: 18, lineHeight: '26px', fontWeight: 600 }}>Works with</h2>
              <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
                {t.works.map((w) => <span key={w} className="badge" style={{ padding: '6px 12px', border: '1px solid var(--border)', color: 'var(--ink)', fontSize: 13 }}>{w}</span>)}
              </div>
            </section>
          )}
          <section className="col" aria-labelledby="why-h" style={{ gap: 12 }}>
            <div className="col" style={{ gap: 2 }}>
              <h2 id="why-h" style={{ fontSize: 18, lineHeight: '26px', fontWeight: 600 }}>Why people upvoted it</h2>
              <span className="cap">Optional one-line reasons left with a vote</span>
            </div>
            <div className="card" style={{ overflow: 'hidden' }}>
              {page.notes.length ? (
                <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                  {page.notes.map((n, i) => (
                    <li key={i} className="row" style={{ gap: 14, alignItems: 'flex-start', padding: '16px 20px', borderTop: i ? '1px solid var(--border)' : undefined }}>
                      <Avatar user={n.user!} size={36} link />
                      <div className="col grow" style={{ minWidth: 0, gap: 4 }}>
                        <Link href={`/u/${n.user!.handle}`} className="link-quiet" style={{ fontSize: 14, fontWeight: 600 }}>{n.user!.displayName}</Link>
                        <p style={{ fontSize: 15, lineHeight: '23px', overflowWrap: 'anywhere' }}>{n.text}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="col" style={{ padding: '28px 20px', gap: 6, textAlign: 'center', alignItems: 'center' }}>
                  <span style={{ fontSize: 15, fontWeight: 600 }}>No reasons yet</span>
                  <span className="muted" style={{ fontSize: 14 }}>Upvote {t.name} and add a line on what it did for you. It shows up here.</span>
                </div>
              )}
            </div>
          </section>
        </div>

        <aside className="col" style={{ flex: '1 1 300px', maxWidth: '100%', gap: 16 }}>
          <section className="card col" aria-labelledby="more-h" style={{ padding: 20, gap: 8 }}>
            <h2 id="more-h" style={{ fontSize: 16, lineHeight: '24px', fontWeight: 600, marginBottom: 4 }}>Also in {t.catLabel}</h2>
            {page.sameCat.length ? page.sameCat.map((x, i) => (
              <Link key={x.id} href={`/toolkit/${x.id}`} className="row link-quiet" style={{ justifyContent: 'space-between', gap: 12, minHeight: 44, borderTop: i ? '1px solid var(--border)' : undefined, fontSize: 14, fontWeight: 500 }}>
                {x.name}<span className="mono cap">{x.votes}</span>
              </Link>
            )) : <p className="muted" style={{ fontSize: 14, lineHeight: '21px' }}>{t.name} is the only tool here so far.</p>}
            <Link className="btn btn-secondary btn-sm" href={`/toolkit/add?cat=${t.cat}`} style={{ alignSelf: 'flex-start', marginTop: 4 }}>Add one to this category</Link>
          </section>
          {page.alsoUpvoted.length > 0 && (
            <section className="card col" aria-labelledby="also-h" style={{ padding: 20, gap: 4 }}>
              <h2 id="also-h" style={{ fontSize: 16, lineHeight: '24px', fontWeight: 600, marginBottom: 8 }}>Upvoted by the same people</h2>
              {page.alsoUpvoted.map((x, i) => (
                <Link key={x.id} href={`/toolkit/${x.id}`} className="row link-quiet" style={{ justifyContent: 'space-between', gap: 12, minHeight: 44, borderTop: i ? '1px solid var(--border)' : undefined, fontSize: 14, fontWeight: 500 }}>
                  {x.name}<span className="cap" style={{ fontWeight: 400 }}>{x.catLabel}</span>
                </Link>
              ))}
            </section>
          )}
          <ReportTool id={t.id} name={t.name} />
        </aside>
      </div>
    </div>
  );
}
