import { ImageResponse } from 'next/og';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { BrandMark } from './brand-mark';

export const alt = 'Agent Usage: see how developers use AI coding agents around the world';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

// The link preview shown when agentusage.app is shared (Slack, WhatsApp, X, LinkedIn, iMessage…).
export default async function OpengraphImage() {
  const [regular, semibold] = await Promise.all([
    readFile(join(process.cwd(), 'assets/ibm-plex-sans-latin-400-normal.woff')),
    readFile(join(process.cwd(), 'assets/ibm-plex-sans-latin-600-normal.woff')),
  ]);
  return new ImageResponse(
    (
      <div style={{ display: 'flex', width: '100%', height: '100%', background: '#F8FAFC', fontFamily: 'Plex', padding: '72px 80px', alignItems: 'center', gap: 64 }}>
        <div style={{ display: 'flex', flexDirection: 'column', flexGrow: 1, gap: 28, maxWidth: 720 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
            <BrandMark size={56} />
            <div style={{ display: 'flex', fontSize: 34, fontWeight: 600, color: '#111827', letterSpacing: '-0.01em' }}>Agent Usage</div>
          </div>
          <div style={{ display: 'flex', fontSize: 60, lineHeight: 1.12, fontWeight: 600, color: '#111827', letterSpacing: '-0.02em' }}>
            See how developers use AI coding agents around the world.
          </div>
          <div style={{ display: 'flex', fontSize: 27, lineHeight: 1.4, color: '#475569' }}>
            A public leaderboard of token usage across Claude Code, Codex, Cursor, Pi and OpenCode.
          </div>
          <div style={{ display: 'flex', fontSize: 26, fontWeight: 600, color: '#4F46E5', marginTop: 8 }}>agentusage.app</div>
        </div>
        <BrandMark size={300} />
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: 'Plex', data: regular, weight: 400, style: 'normal' },
        { name: 'Plex', data: semibold, weight: 600, style: 'normal' },
      ],
    },
  );
}
