import type { MetadataRoute } from 'next';

const base = process.env.BETTER_AUTH_URL ?? 'https://agentusage.app';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/api/', '/write', '/dashboard', '/notifications', '/onboarding', '/cli', '/connect', '/rankings/vote', '/rankings/add', '/toolkit/add'] },
    sitemap: `${base}/sitemap.xml`,
  };
}
