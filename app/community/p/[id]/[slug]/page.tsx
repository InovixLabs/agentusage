import type { Metadata, ResolvingMetadata } from 'next';
import { headers } from 'next/headers';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { cache } from 'react';
import { Discussion } from '@/components/Discussion';
import { PostActions, PostOwnerBar, type Access } from '@/components/PostActions';
import { Avatar, Tags } from '@/components/ui';
import { discussion, postPage, publicUser } from '@/lib/community-api';
import { shortDate } from '@/lib/community';
import { sessionProfile } from '@/lib/http';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ id: string; slug: string }> };

/** One read per request, shared by generateMetadata and the page. */
const load = cache(async (id: string) => {
  const viewer = await sessionProfile({ headers: await headers() });
  return { viewer, page: await postPage(id, viewer?._id) };
});

export async function generateMetadata({ params }: Props, parent: ResolvingMetadata): Promise<Metadata> {
  const { page } = await load((await params).id);
  if (!page) return { title: 'Post not found · Agent Usage', robots: { index: false } };
  // Setting openGraph/twitter here replaces the site's share image, so carry it over when there's no cover.
  const site = await parent;
  const cover = page.cover ? [{ url: page.cover, alt: page.coverAlt }] : null;
  return {
    title: `${page.title} · Agent Usage`,
    description: page.excerpt,
    alternates: { canonical: page.url },
    robots: page.state === 'published' ? undefined : { index: false, follow: false },
    openGraph: {
      type: 'article', siteName: 'Agent Usage', title: page.title, description: page.excerpt, url: page.url,
      publishedTime: page.date, authors: [page.author.displayName], tags: page.tags,
      images: cover ?? site.openGraph?.images,
    },
    twitter: { card: 'summary_large_image', title: page.title, description: page.excerpt, images: cover ?? site.twitter?.images },
  };
}

export default async function Page({ params }: Props) {
  const { id, slug } = await params;
  const { viewer, page } = await load(id);
  if (!page) notFound();
  if (slug !== page.slug) redirect(page.url);
  const comments = page.state === 'published' ? await discussion(id, viewer?._id) : null;
  const access: Access = !viewer ? 'guest' : page.isAuthor ? 'author' : !viewer.handle ? 'nohandle' : 'member';
  const a = page.author;

  return (
    <div style={{ background: 'var(--bg-card)' }}>
      {page.isAuthor && <PostOwnerBar id={page.id} state={page.state} hasChanges={page.hasChanges} votes={page.votes} comments={page.comments} />}
      <div className="wrap" style={{ paddingTop: 48, paddingBottom: 88 }}>
        <article style={{ maxWidth: 720, margin: '0 auto' }}>
          {page.tags.length > 0 && <div style={{ marginBottom: 18 }}><Tags tags={page.tags} /></div>}
          <h1 className="serif" style={{ fontSize: 'clamp(32px, 4.6vw, 42px)', lineHeight: 1.2, fontWeight: 600, letterSpacing: '-0.015em', overflowWrap: 'break-word' }}>{page.title}</h1>

          <div className="row" style={{ marginTop: 28, gap: 12 }}>
            <Avatar user={a} size={44} link />
            <div className="col" style={{ gap: 2 }}>
              {a.handle
                ? <Link className="link-quiet" href={`/u/${a.handle}`} style={{ fontSize: 15, fontWeight: 600 }}>{a.displayName}</Link>
                : <span style={{ fontSize: 15, fontWeight: 600 }}>{a.displayName}</span>}
              <span style={{ fontSize: 14, color: 'var(--ink-muted)' }}><time dateTime={page.date}>{shortDate(page.date)}</time> · {page.readMins} min read</span>
            </div>
          </div>

          {page.cover && (
            <figure style={{ margin: '36px 0 40px' }}>
              <img src={page.cover} alt={page.coverAlt} style={{ display: 'block', width: '100%', height: 'auto', borderRadius: 12, background: 'var(--bg-subtle)' }} />
            </figure>
          )}

          {/* page.html comes from lib/richtext.ts render(): every string escaped, tags allowlisted. */}
          <div className="article" style={{ marginTop: page.cover ? 0 : 36 }} dangerouslySetInnerHTML={{ __html: page.html }} />

          {page.project && a.handle && (
            <Link href={`/u/${a.handle}?tab=projects`} className="row" style={{ marginTop: 36, gap: 14, padding: '16px 18px', border: '1px solid var(--border)', borderRadius: 12, color: 'var(--ink)', textDecoration: 'none' }}>
              <span aria-hidden="true" style={{ width: 52, height: 40, borderRadius: 6, background: 'var(--connected-soft)', flex: '0 0 auto' }} />
              <span className="col" style={{ gap: 2, minWidth: 0 }}>
                <span className="cap">Related project</span>
                <span style={{ fontSize: 15, fontWeight: 600 }}>{page.project.name}</span>
              </span>
            </Link>
          )}

          <PostActions id={page.id} url={page.url} title={page.title} votes={page.votes} voted={page.voted} access={access} />

          <section aria-label="About the author" style={{ marginTop: 32, padding: 24, borderRadius: 14, background: 'var(--bg-page)', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 18 }}>
            <Avatar user={a} size={56} />
            <div className="col" style={{ flex: '1 1 300px', minWidth: 0, gap: 4 }}>
              <span style={{ fontSize: 13, color: 'var(--ink-muted)' }}>Written by</span>
              <span style={{ fontSize: 18, fontWeight: 600 }}>{a.displayName}</span>
              {a.headline && <span style={{ fontSize: 14, lineHeight: '21px', color: 'var(--ink-muted)' }}>{a.headline}</span>}
            </div>
            {a.handle && <Link className="btn btn-secondary" href={`/u/${a.handle}`}>View profile</Link>}
          </section>

          {comments ? (
            <Discussion postId={page.id} url={page.url} initial={comments} me={viewer ? publicUser(viewer) : null} banned={!!viewer?.communityBanned} />
          ) : (
            <section id="comments" aria-labelledby="disc-h" style={{ marginTop: 48, display: 'flex', flexDirection: 'column', gap: 20 }}>
              <h2 id="disc-h" style={{ fontSize: 22, lineHeight: '28px', fontWeight: 600 }}>Discussion</h2>
              <p style={{ padding: 16, borderRadius: 10, background: 'var(--bg-subtle)', fontSize: 14, color: 'var(--ink-muted)' }}>
                {page.state === 'removed'
                  ? 'Comments are hidden because a moderator removed this post.'
                  : 'Comments are hidden while the post is unpublished. They come back when you publish again.'}
              </p>
            </section>
          )}
        </article>
      </div>
    </div>
  );
}
