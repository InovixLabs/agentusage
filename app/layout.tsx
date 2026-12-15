import type { Metadata } from 'next';
import { IBM_Plex_Mono, IBM_Plex_Sans, IBM_Plex_Serif } from 'next/font/google';
import { Shell } from '@/components/Shell';
import './globals.css';

const sans = IBM_Plex_Sans({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-plex-sans' });
const mono = IBM_Plex_Mono({ subsets: ['latin'], weight: ['400', '500'], variable: '--font-plex-mono' });
const serif = IBM_Plex_Serif({ subsets: ['latin'], weight: ['400', '600'], style: ['normal', 'italic'], variable: '--font-plex-serif' });

const description = 'The leaderboard for AI coding agents. Connect Claude Code, Codex, Cursor and more, and see where your token usage ranks by country, tool and model. Plus a profile and a community for agent workflows.';

export const metadata: Metadata = {
  // Absolute base for link-preview URLs (og:image etc.). BETTER_AUTH_URL is the public site URL.
  metadataBase: new URL(process.env.BETTER_AUTH_URL ?? 'https://agentusage.app'),
  title: 'Agent Usage',
  description,
  applicationName: 'Agent Usage',
  openGraph: { type: 'website', siteName: 'Agent Usage', title: 'Agent Usage', description, url: '/' },
  twitter: { card: 'summary_large_image', title: 'Agent Usage', description },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable} ${serif.variable}`}>
      <body><Shell>{children}</Shell></body>
    </html>
  );
}
