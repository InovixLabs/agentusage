import type { Metadata } from 'next';
import { headers } from 'next/headers';
import Link from 'next/link';
import { CommunityMore } from '@/components/CommunityMore';
import { PostCard } from '@/components/PostCard';
import { Icon } from '@/components/ui';
import { feed } from '@/lib/community-api';
import { TAGS, TOPICS } from '@/lib/community';
import { sessionProfile } from '@/lib/http';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Community · Agent Usage',
  description: 'See what people are building with agents. Share your process, ask a question, or show something you shipped.',
  alternates: { canonical: '/community' },
};

type Sort = 'latest' | 'top';
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';
const feedHref = (o: { sort: Sort; q: string; tag: string }) => {
  const qs = new URLSearchParams();
  if (o.sort === 'top') qs.set('sort', 'top');
  if (o.q) qs.set('q', o.q);
  if (o.tag) qs.set('tag', o.tag);
  const s = qs.toString();
  return s ? `/community?${s}` : '/community';
};

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const sort: Sort = one(sp.sort) === 'top' ? 'top' : 'latest';
  const q = one(sp.q).trim().slice(0, 80);
  const tag = TAGS.includes(one(sp.tag)) ? one(sp.tag) : '';
  const filtered = !!(q || tag);

  const [viewer, page] = await Promise.all([sessionProfile({ headers: await headers() }), feed({ sort, q, tag, limit: 10 })]);
  const write = viewer?.handle ? '/write' : viewer ? '/onboarding?next=/write' : '/signin?next=/write';
  // An empty unfiltered "Top this week" only means nothing is new this week, not that Community is empty.
  const nothingAtAll = !page.posts.length && !filtered && (sort === 'latest' || !(await feed({ sort: 'latest', limit: 1 })).posts.length);
  const chips = ['', ...TOPICS, ...(tag && !(TOPICS as readonly string[]).includes(tag) ? [tag] : [])];

  return (
    <>
      <div style={{ background: 'var(--bg-card)', borderBottom: '1px solid var(--border)' }}>
        <div className="wrap" style={{ paddingTop: 44, paddingBottom: 36, display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 20 }}>
          <div className="col" style={{ flex: '1 1 520px', gap: 10 }}>
            <h1 style={{ fontSize: 34, lineHeight: '42px', fontWeight: 600, letterSpacing: '-0.02em' }}>See what people are building with agents.</h1>
            <p style={{ fontSize: 17, lineHeight: '27px', color: 'var(--ink-muted)' }}>Share your process, ask a question, or show something you shipped.</p>
          </div>
          <Link className="btn btn-primary" href={write}><Icon name="pencil" />Write a post</Link>
        </div>
      </div>

      <div className="wrap" style={{ paddingTop: 28, paddingBottom: 72, display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: 48 }}>
        <div style={{ flex: '999 1 600px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'space-between', gap: '12px 20px' }}>
            <nav aria-label="Sort posts" className="row" style={{ borderBottom: '1px solid var(--border)', gap: 20 }}>
              {(['latest', 'top'] as const).map((s) => (
                <Link key={s} href={feedHref({ sort: s, q, tag })} aria-current={s === sort ? 'page' : undefined}
                  style={{
                    display: 'inline-flex', alignItems: 'center', minHeight: 44, padding: '0 4px', marginBottom: -1, textDecoration: 'none',
                    fontSize: 15, fontWeight: 500, color: s === sort ? 'var(--ink)' : 'var(--ink-muted)',
                    borderBottom: `2px solid ${s === sort ? 'var(--ink)' : 'transparent'}`,
                  }}>
                  {s === 'top' ? 'Top this week' : 'Latest'}
                </Link>
              ))}
            </nav>
            <style href="community-search" precedence="default">{'.feed-search:focus-within{outline:2px solid var(--accent);outline-offset:2px}.feed-search input:focus-visible{outline:none}'}</style>
            <form role="search" action="/community" className="row feed-search"
              style={{ flex: '0 1 300px', minHeight: 40, gap: 8, padding: '0 12px', border: '1px solid var(--border-control)', borderRadius: 999, background: 'var(--bg-card)' }}>
              <span className="muted row"><Icon name="search" /></span>
              <label htmlFor="q" className="sr-only">Search posts</label>
              <input id="q" name="q" type="search" defaultValue={q} placeholder="Search posts" maxLength={80}
                style={{ flex: '1 1 auto', minWidth: 0, minHeight: 38, border: 0, background: 'transparent', fontSize: 14, color: 'var(--ink)' }} />
              {sort === 'top' && <input type="hidden" name="sort" value="top" />}
              {tag && <input type="hidden" name="tag" value={tag} />}
            </form>
          </div>
          {sort === 'top' && (
            <p className="cap" style={{ marginTop: -4, fontSize: 13 }}>Most upvoted posts first published in the last 7 days (UTC). Editing a post doesn&apos;t move it up.</p>
          )}
          <nav aria-label="Filter by topic" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {chips.map((t) => (
              <Link key={t || 'all'} className={t === tag ? 'chip on' : 'chip'} href={feedHref({ sort, q, tag: t })} aria-current={t === tag ? 'true' : undefined}>
                {t || 'All'}
              </Link>
            ))}
          </nav>

          {page.posts.length > 0 && (
            <div className="col">
              {page.posts.map((p) => <PostCard key={p.id} p={p} />)}
              <CommunityMore key={`${sort}|${q}|${tag}`} sort={sort} q={q} tag={tag} offset={page.posts.length} more={page.more} />
            </div>
          )}

          {nothingAtAll && (
            <div className="card col" style={{ padding: '48px 32px', alignItems: 'center', gap: 12, textAlign: 'center' }}>
              <h2 style={{ fontSize: 22, lineHeight: '28px', fontWeight: 600 }}>No posts yet</h2>
              <p style={{ maxWidth: 420, fontSize: 15, lineHeight: '24px', color: 'var(--ink-muted)' }}>
                Be the first to share what you&apos;re building with agents. Questions count too: a good question helps the next person.
              </p>
              <Link className="btn btn-primary" href={write} style={{ marginTop: 8 }}>Write the first post</Link>
            </div>
          )}

          {!page.posts.length && !nothingAtAll && (
            <div className="col" style={{ padding: '36px 0', alignItems: 'flex-start', gap: 12 }}>
              <h2 style={{ fontSize: 20, lineHeight: '28px', fontWeight: 600 }}>
                {q ? `No posts match “${q}”` : tag ? `No posts in ${tag} yet` : 'Nothing published this week yet'}
              </h2>
              <p style={{ fontSize: 15, lineHeight: '24px', color: 'var(--ink-muted)' }}>
                {filtered ? 'Try a different word, or clear the filters to see every post.' : 'Nothing was first published in the last 7 days. The latest posts are still there.'}
              </p>
              <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
                {filtered
                  ? <Link className="btn btn-secondary btn-sm" href={feedHref({ sort, q: '', tag: '' })}>Clear search and filters</Link>
                  : <Link className="btn btn-secondary btn-sm" href="/community">See the latest posts</Link>}
                <Link className="btn btn-secondary btn-sm" href={write}>{filtered ? 'Ask about it' : 'Write a post'}</Link>
              </div>
            </div>
          )}
        </div>

        <aside aria-label="About Community" style={{ flex: '1 1 280px', display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="card col" style={{ padding: 22, gap: 10 }}>
            <h2 style={{ fontSize: 18, lineHeight: '26px', fontWeight: 600 }}>Start a discussion</h2>
            <p style={{ fontSize: 14, lineHeight: '22px', color: 'var(--ink-muted)' }}>Ask a question, share a workflow, or show what you shipped. Short posts are welcome.</p>
            <Link className="btn btn-secondary" href={write} style={{ alignSelf: 'flex-start', marginTop: 4 }}>Write a post</Link>
          </div>
          <div className="col" style={{ padding: '0 4px', gap: 12 }}>
            <h2 className="label">What makes a good post here</h2>
            <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 8, fontSize: 14, lineHeight: '21px', color: 'var(--ink-muted)' }}>
              <li>Say what you tried, not only what worked.</li>
              <li>Share the plan or prompt if you can.</li>
              <li>Credit the people and tools you built on.</li>
            </ul>
            <Link href="/guidelines" style={{ fontSize: 13, alignSelf: 'flex-start' }}>Community guidelines</Link>
          </div>
          <div style={{ padding: '16px 4px 0', borderTop: '1px solid var(--border)' }}>
            <p className="cap" style={{ fontSize: 13, lineHeight: '19px' }}>Upvotes show interest, one per person. They don&apos;t rank expertise, and token usage never adds weight.</p>
          </div>
        </aside>
      </div>
    </>
  );
}
