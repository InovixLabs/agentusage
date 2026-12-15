import type { NextConfig } from 'next';

const config: NextConfig = {
  output: 'standalone', // self-contained server for Docker; Vercel ignores it
  // A stray package-lock.json in a parent folder would otherwise make Next guess the wrong project root.
  outputFileTracingRoot: import.meta.dirname,
  turbopack: { root: import.meta.dirname },
  // No global CSP: /api/assets sets its own sandbox CSP and must keep it.
  headers: () => [{
    source: '/:path*',
    headers: [
      { key: 'X-Frame-Options', value: 'DENY' }, // no clickjacking, e.g. of the /cli approve page
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
    ],
  }],
};
export default config;
