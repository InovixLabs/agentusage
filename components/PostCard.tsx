// One post in the Community feed. No hooks, so the server page and the Load more island both render it.
import Link from 'next/link';
import type { PostCard as Card } from '@/lib/community-api';
import { shortDate } from '@/lib/community';
import { Avatar, Icon, Tags } from './ui';

export function PostCard({ p }: { p: Card }) {
  return (
    <article style={{ padding: '26px 0', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'flex-start', gap: 28 }}>
      <div style={{ flex: '1 1 auto', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 9 }}>
        <div className="row" style={{ flexWrap: 'wrap', gap: 8, fontSize: 13, color: 'var(--ink-muted)' }}>
          <Avatar user={p.author} size={24} link />
          {p.author.handle
            ? <Link className="link-quiet" href={`/u/${p.author.handle}`} style={{ fontWeight: 500 }}>{p.author.displayName}</Link>
            : <span style={{ color: 'var(--ink)', fontWeight: 500 }}>{p.author.displayName}</span>}
          {p.tags[0] && <span>in {p.tags[0]}</span>}
          <span aria-hidden="true">·</span>
          <time dateTime={p.date}>{shortDate(p.date)}</time>
        </div>
        <h2 className="serif" style={{ fontSize: 22, lineHeight: '29px', fontWeight: 600, letterSpacing: '-0.01em', overflowWrap: 'anywhere' }}>
          <Link className="link-quiet" href={p.url}>{p.title}</Link>
        </h2>
        {p.excerpt && <p className="lines-2" style={{ fontSize: 15, lineHeight: '24px', color: 'var(--ink-muted)' }}>{p.excerpt}</p>}
        <div className="row" style={{ flexWrap: 'wrap', gap: '8px 16px', marginTop: 4 }}>
          <Tags tags={p.tags} />
          <span style={{ flex: '1 1 auto' }} />
          <span className="cap row" style={{ gap: 5 }}>
            <Icon name="up" size={14} /><span className="mono">{p.votes}</span><span className="sr-only">upvotes</span>
          </span>
          <span className="cap row" style={{ gap: 5 }}>
            <Icon name="comment" size={14} /><span className="mono">{p.comments}</span><span className="sr-only">comments</span>
          </span>
          <span className="cap">{p.readMins} min read</span>
        </div>
      </div>
      {p.cover && (
        <img className="hide-sm" src={p.cover} alt={p.coverAlt} width={132} height={96} loading="lazy"
          style={{ flex: '0 0 132px', width: 132, height: 96, objectFit: 'cover', borderRadius: 8, background: 'var(--bg-subtle)' }} />
      )}
    </article>
  );
}
