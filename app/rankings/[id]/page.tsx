import type { Metadata } from 'next';
import { headers } from 'next/headers';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { pct } from '@/components/Rankings';
import { ReportEntry, VoteButton } from '@/components/RankingsClient';
import { Avatar, Icon } from '@/components/ui';
import { sessionProfile } from '@/lib/http';
import { entryPage } from '@/lib/rankings-api';

export const dynamic = 'force-dynamic';

const load = cache(async (id: string) => {
  const viewer = await sessionProfile({ headers: await headers() });
  return { viewer, page: await entryPage(id, viewer?._id) };
});

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { page } = await load((await params).id);
  if (!page) return { title: 'Not found · Agent Usage' };
  const e = page.entry;
  return {
    title: `${e.name} · Rankings · Agent Usage`,
    description: `${e.name} by ${e.maker}: community votes and share of reported tokens on Agent Usage.`,
    alternates: { canonical: `/rankings/${e.id}` },
  };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { page } = await load((await params).id);
  if (!page) notFound();
  const e = page.entry;
  const isTool = e.kind === 'tool';
  const lead = page.standings[0];
  const stats = [
    ...page.standings.map((s) => ({ k: s.label, v: `#${s.rank}`, note: `of ${s.of} · ${s.votes.toLocaleString('en-US')} ${s.votes === 1 ? 'vote' : 'votes'} this month` })),
    { k: 'Usage share', v: page.share ? pct(page.share) : '—', note: `of reported tokens, ${page.monthLabel}` },
    { k: 'Builders using it', v: page.builders ? page.builders.toLocaleString('en-US') : '—', note: 'reported this month' },
  ];

  return (
    <div className="page" style={{ maxWidth: 1168, gap: 24 }}>
      <Link href={isTool ? '/rankings/tools' : '/rankings'} className="row" style={{ gap: 8, fontSize: 14, fontWeight: 500, alignSelf: 'flex-start' }}><Icon name="back" />Rankings</Link>

      <div className="row" style={{ flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: 20 }}>
        <div className="row" style={{ gap: 16 }}>
          <span aria-hidden="true" style={{ width: 56, height: 56, borderRadius: 14, background: e.open ? 'var(--connected-soft)' : 'var(--accent-soft)', color: e.open ? 'var(--connected)' : 'var(--accent-hover)', fontSize: 22, fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{e.maker[0]?.toUpperCase()}</span>
          <div className="col" style={{ gap: 6 }}>
            <h1 className="title" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>{e.name}{e.isNew && <span className="badge b-accent">New</span>}</h1>
            <div className="row muted" style={{ flexWrap: 'wrap', gap: 8, fontSize: 14 }}>
              <span>{e.maker}</span>
              <span className={`badge ${e.open ? 'b-connected' : 'b-neutral'}`}>{e.license}</span>
              {e.price && <span className="mono" style={{ fontSize: 13 }}>{e.price} per 1M</span>}
              <a href={e.link} target="_blank" rel="noopener nofollow" className="row" style={{ gap: 4 }}>Official page<Icon name="external" size={14} /></a>
            </div>
            <span className="cap">{e.addedBy ? <>Added by <Link href={`/u/${e.addedBy.handle}`}>@{e.addedBy.handle}</Link> on {new Date(e.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })}</> : 'On the ballot from the start'}</span>
          </div>
        </div>
        <div className="row" style={{ flexWrap: 'wrap', gap: 12 }}>
          {page.standings.map((s) => (
            <div key={s.category} className="col" style={{ alignItems: 'flex-end', gap: 4 }}>
              <span className="cap">{s.label}</span>
              <VoteButton category={s.category} entryId={e.id} name={e.name} votes={s.votes} voted={s.voted} />
            </div>
          ))}
        </div>
      </div>

      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16 }}>
        {stats.map((s) => (
          <div key={s.k} className="card col" style={{ padding: 20, gap: 6 }}>
            <span className="cap" style={{ fontSize: 13 }}>{s.k}</span>
            <span className="mono" style={{ fontSize: 28, lineHeight: '34px', fontWeight: 500 }}>{s.v}</span>
            <span className="cap">{s.note}</span>
          </div>
        ))}
      </div>

      <div className="row" style={{ flexWrap: 'wrap', gap: 24, alignItems: 'flex-start' }}>
        <section className="card col" aria-labelledby="run-h" style={{ flex: '1 1 380px', padding: 24, gap: 14 }}>
          <h2 id="run-h" style={{ fontSize: 18, lineHeight: '26px', fontWeight: 600 }}>{isTool ? 'Models run through it' : 'Run through'}</h2>
          <span className="cap" style={{ marginTop: -8 }}>{isTool ? "Share of this tool's reported tokens by model" : 'Coding tools reporting this model'}, {page.monthLabel}</span>
          {page.runWith.length ? page.runWith.map((t) => (
            <div key={t.name} style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 160px) minmax(0, 1fr) 48px', alignItems: 'center', gap: 10, fontSize: 14 }}>
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.name}</span>
              <span aria-hidden="true" style={{ height: 8, borderRadius: 999, background: 'var(--bg-subtle)', overflow: 'hidden' }}><span style={{ display: 'block', height: '100%', width: `${Math.max(2, t.pct)}%`, background: 'var(--accent)', borderRadius: 999 }} /></span>
              <span className="mono" style={{ textAlign: 'right', fontWeight: 500 }}>{t.pct}%</span>
            </div>
          )) : <p className="muted" style={{ fontSize: 14 }}>No reported usage this month yet. It shows up here once the companion sees people running it.</p>}
        </section>

        <section className="col" aria-labelledby="why-h" style={{ flex: '1.4 1 480px', minWidth: 0, gap: 14 }}>
          <h2 id="why-h" style={{ fontSize: 18, lineHeight: '26px', fontWeight: 600 }}>Why people pick it</h2>
          <div className="card" style={{ overflow: 'hidden' }}>
            {page.notes.length ? (
              <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                {page.notes.map((n, i) => (
                  <li key={i} className="row" style={{ gap: 14, alignItems: 'flex-start', padding: '16px 20px', borderTop: i ? '1px solid var(--border)' : undefined }}>
                    <Avatar user={n.user!} size={36} link />
                    <div className="col grow" style={{ minWidth: 0, gap: 4 }}>
                      <div className="row" style={{ flexWrap: 'wrap', gap: '6px 10px', fontSize: 14 }}>
                        <Link href={`/u/${n.user!.handle}`} className="link-quiet" style={{ fontWeight: 600 }}>{n.user!.displayName}</Link>
                        <span className="cap">{n.category}</span>
                        {n.usesIt && <span className="badge b-connected">Uses it</span>}
                      </div>
                      <p style={{ fontSize: 15, lineHeight: '23px', overflowWrap: 'anywhere' }}>{n.text}</p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="col" style={{ padding: '28px 20px', gap: 6, textAlign: 'center', alignItems: 'center' }}>
                <span style={{ fontSize: 15, fontWeight: 600 }}>No reasons shared yet</span>
                <span className="muted" style={{ fontSize: 14 }}>Vote for {e.name} and add a line on why. It shows up here.</span>
                <Link className="btn btn-secondary btn-sm" href={`/rankings/vote#${lead.category}`} style={{ marginTop: 8 }}>Vote with a reason</Link>
              </div>
            )}
          </div>
          <p className="cap">"Uses it" means the voter's reported tokens this month include {e.name}. Votes without it count the same.</p>
        </section>
      </div>
      <ReportEntry id={e.id} name={e.name} />
    </div>
  );
}
