import type { Metadata } from 'next';
import { headers } from 'next/headers';
import Link from 'next/link';
import { SegLinks } from '@/components/Rankings';
import { ToolVote } from '@/components/ToolkitClient';
import { Icon } from '@/components/ui';
import { sessionProfile } from '@/lib/http';
import { directory } from '@/lib/toolkit-api';
import { isToolCategory, TOOL_CATEGORIES, TOOL_MARK as MARK, type ToolCategory } from '@/lib/toolkit';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Toolkit · Agent Usage',
  description: 'Tools that make coding agents faster, cheaper and better at the job, added by builders and ranked by their votes.',
  alternates: { canonical: '/toolkit' },
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const cat = isToolCategory(one(sp.cat)) ? one(sp.cat) as ToolCategory : null;
  const sort = one(sp.sort) === 'new' ? 'new' : 'top';
  const q = one(sp.q).slice(0, 80);
  const href = (o: { cat?: string | null; sort?: string }) => {
    const p = new URLSearchParams();
    const c = o.cat === undefined ? cat : o.cat, s = o.sort ?? sort;
    if (c) p.set('cat', c);
    if (s !== 'top') p.set('sort', s);
    if (q) p.set('q', q);
    return p.size ? `/toolkit?${p}` : '/toolkit';
  };
  const viewer = await sessionProfile({ headers: await headers() });
  const d = await directory({ cat, sort, q, viewerId: viewer?._id });
  const heading = cat ? TOOL_CATEGORIES[cat].label : 'All tools';
  const cats: [ToolCategory | null, string, string][] = [[null, 'All tools', 'Everything, most voted first'], ...Object.entries(TOOL_CATEGORIES).map(([k, c]) => [k as ToolCategory, c.label, c.desc] as [ToolCategory, string, string])];

  return (
    <div className="page" style={{ maxWidth: 1168, gap: 24 }}>
      <div className="row" style={{ flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16 }}>
        <div className="col" style={{ gap: 6, maxWidth: 680 }}>
          <h1 className="title">Toolkit</h1>
          <p className="muted" style={{ fontSize: 15, lineHeight: '24px' }}>Tools that make coding agents faster, cheaper and better at the job. Added by builders, ranked by their votes.</p>
        </div>
        <Link className="btn btn-primary" href={cat ? `/toolkit/add?cat=${cat}` : '/toolkit/add'}><Icon name="plus" />Add a tool</Link>
      </div>

      <div className="row" style={{ flexWrap: 'wrap', gap: 24, alignItems: 'flex-start' }}>
        <aside aria-label="Categories" className="col" style={{ flex: '1 1 240px', maxWidth: '100%', gap: 12 }}>
          <span className="label" style={{ color: 'var(--ink-muted)' }}>Categories</span>
          <nav className="card col" style={{ padding: 8, gap: 2 }}>
            {cats.map(([k, label, desc]) => {
              const on = k === cat;
              return (
                <Link key={k ?? 'all'} href={href({ cat: k })} aria-current={on ? 'page' : undefined} scroll={false} className="row"
                  style={{ minHeight: 52, padding: '8px 12px', borderRadius: 10, justifyContent: 'space-between', gap: 12, textDecoration: 'none', color: 'var(--ink)', background: on ? 'var(--accent-soft)' : undefined, boxShadow: on ? 'inset 0 0 0 1px #C7D2FE' : undefined }}>
                  <span className="col" style={{ gap: 2, minWidth: 0 }}>
                    <span style={{ fontSize: 14, lineHeight: '20px', fontWeight: 600 }}>{label}</span>
                    <span className="cap">{desc}</span>
                  </span>
                  <span className="mono cap" style={{ fontSize: 13, fontWeight: 500 }}>{(k ? d.counts[k] : d.counts.all) ?? 0}</span>
                </Link>
              );
            })}
          </nav>
          <p className="cap">The eight categories are fixed. Every tool lives in exactly one, so the list stays easy to browse.</p>
        </aside>

        <section aria-labelledby="list-h" className="col" style={{ flex: '999 1 560px', minWidth: 0, gap: 16 }}>
          <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'space-between', gap: 12 }}>
            <div className="col" style={{ gap: 2 }}>
              <h2 id="list-h" style={{ fontSize: 18, lineHeight: '26px', fontWeight: 600 }}>{q ? `Results for "${q}"` : heading}</h2>
              <span className="cap">{q ? `${d.tools.length} in ${heading}` : cat ? TOOL_CATEGORIES[cat].desc : 'Every category, most voted first'}</span>
            </div>
            <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
              <form role="search" action="/toolkit" className="row" style={{ gap: 0 }}>
                {cat && <input type="hidden" name="cat" value={cat} />}
                {sort !== 'top' && <input type="hidden" name="sort" value={sort} />}
                <label className="row input" style={{ gap: 8, width: 220, maxWidth: '100%' }}>
                  <Icon name="search" />
                  <span className="sr-only">Search tools</span>
                  <input type="search" name="q" defaultValue={q} placeholder="Search tools" style={{ border: 0, outline: 'none', background: 'transparent', font: 'inherit', fontSize: 14, width: '100%', minWidth: 0 }} />
                </label>
              </form>
              <SegLinks label="Sort" items={(['top', 'new'] as const).map((s) => ({ key: s, label: s === 'top' ? 'Top' : 'New', href: href({ sort: s }), on: s === sort }))} />
            </div>
          </div>

          <div className="card" style={{ overflow: 'hidden' }}>
            {d.tools.length ? (
              <ol style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                {d.tools.map((t, i) => (
                  <li key={t.id} className="row" style={{ alignItems: 'flex-start', gap: 14, padding: '18px 20px', borderTop: i ? '1px solid var(--border)' : undefined }}>
                    <span className="mono muted" style={{ width: 24, textAlign: 'right', paddingTop: 10, fontWeight: 500 }}>{i + 1}</span>
                    <span aria-hidden="true" style={{ flex: 'none', width: 44, height: 44, borderRadius: 12, background: MARK[t.cat][0], color: MARK[t.cat][1], fontSize: 18, fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{t.name[0].toUpperCase()}</span>
                    <div className="col grow" style={{ minWidth: 0, gap: 6 }}>
                      <span className="row" style={{ flexWrap: 'wrap', alignItems: 'baseline', gap: '4px 10px' }}>
                        <Link href={`/toolkit/${t.id}`} className="link-quiet" style={{ fontSize: 16, fontWeight: 600 }}>{t.name}</Link>
                        {t.repo && <span className="mono cap">{t.repo}</span>}
                        {t.isNew && <span className="badge b-accent">New</span>}
                      </span>
                      <p className="muted" style={{ margin: 0, fontSize: 14, lineHeight: '21px' }}>{t.summary}</p>
                      <span className="row cap" style={{ flexWrap: 'wrap', gap: '6px 8px' }}>
                        <Link href={href({ cat: t.cat })} className="badge b-neutral" style={{ textDecoration: 'none' }}>{t.catLabel}</Link>
                        {t.works.length > 0 && <span>Works with {t.works.join(', ')}</span>}
                        {t.addedBy && <><span aria-hidden="true">·</span><span>Added by <Link href={`/u/${t.addedBy.handle}`}>@{t.addedBy.handle}</Link></span></>}
                      </span>
                    </div>
                    <ToolVote id={t.id} name={t.name} votes={t.votes} voted={t.voted} />
                  </li>
                ))}
              </ol>
            ) : (
              <div className="col" style={{ padding: '48px 24px', alignItems: 'center', gap: 8, textAlign: 'center' }}>
                <span style={{ fontSize: 15, fontWeight: 600 }}>{q ? `Nothing matches "${q}"` : `Nothing in ${heading} yet`}</span>
                <span className="muted" style={{ fontSize: 14, maxWidth: 420 }}>Know a tool that belongs here? Add it and it shows up with your name on it.</span>
                <Link className="btn btn-secondary btn-sm" style={{ marginTop: 8 }} href={cat ? `/toolkit/add?cat=${cat}` : '/toolkit/add'}>Add the first one</Link>
              </div>
            )}
          </div>

          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16 }}>
            {[
              ['One vote per tool', 'Upvote what actually saved you time. Click again to take it back.'],
              ['Anyone can add', 'Claim your name, paste a link, pick a category. Your handle stays on it.'],
              ['No duplicates, no spam', 'Each link can be listed once. Three additions a day. Anything can be reported.'],
            ].map(([h, p]) => (
              <div key={h} className="card col" style={{ padding: 20, gap: 4 }}>
                <span style={{ fontSize: 14, fontWeight: 600 }}>{h}</span>
                <span className="muted" style={{ fontSize: 13, lineHeight: '19px' }}>{p}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
