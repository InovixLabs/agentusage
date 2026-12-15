import type { MetadataRoute } from 'next';
import { posts, profiles } from '@/lib/db';

// Read from the database on request: there's no database during the Docker build.
export const dynamic = 'force-dynamic';

const base = process.env.BETTER_AUTH_URL ?? 'https://agentusage.app';

/** Only intentionally public pages: published posts and claimed profiles. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [ps, people] = await Promise.all([
    posts.find({ status: 'published', removed: { $ne: true } }, { projection: { published: 1, publishedAt: 1 } }).sort({ publishedAt: -1 }).limit(5000).toArray(),
    profiles.find({ handle: { $type: 'string' } }, { projection: { handle: 1 } }).limit(5000).toArray(),
  ]);
  return [
    { url: `${base}/`, changeFrequency: 'daily', priority: 1 },
    { url: `${base}/community`, changeFrequency: 'hourly', priority: 0.9 },
    { url: `${base}/rankings`, changeFrequency: 'daily', priority: 0.8 },
    { url: `${base}/rankings/tools`, changeFrequency: 'daily', priority: 0.7 },
    { url: `${base}/toolkit`, changeFrequency: 'daily', priority: 0.7 },
    { url: `${base}/leaderboard`, changeFrequency: 'hourly', priority: 0.7 },
    { url: `${base}/water`, changeFrequency: 'monthly', priority: 0.6 },
    ...ps.map((p) => ({ url: `${base}/community/p/${p._id}/${p.published!.slug}`, lastModified: p.publishedAt ?? undefined, priority: 0.8 })),
    ...people.map((p) => ({ url: `${base}/u/${p.handle}`, priority: 0.6 })),
  ];
}
