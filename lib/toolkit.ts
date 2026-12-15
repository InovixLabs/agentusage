// Toolkit: a directory of tools that make coding agents better, in eight fixed categories. Pure rules and seed data.

export const TOOL_CATEGORIES = {
  product: { label: 'Product building', desc: 'Ship apps, UIs and documents' },
  tokens: { label: 'Token optimization', desc: 'Same result, fewer tokens' },
  context: { label: 'Context and memory', desc: 'The right knowledge of your code' },
  skills: { label: 'Skills and workflows', desc: 'Process, plans and habits' },
  security: { label: 'Security and testing', desc: 'Audits, reversing, coverage' },
  harness: { label: 'Harness and evals', desc: 'Tune and measure the scaffolding' },
  browser: { label: 'Browser and computer use', desc: 'See and drive real apps' },
  mcp: { label: 'MCP and integrations', desc: 'Connect agents to services' },
} as const;
export type ToolCategory = keyof typeof TOOL_CATEGORIES;
/** Letter-tile colours per category (soft background, strong letter), as design-token CSS variables. */
export const TOOL_MARK: Record<ToolCategory, [string, string]> = {
  product: ['var(--accent-soft)', 'var(--accent-hover)'], tokens: ['var(--connected-soft)', 'var(--connected)'],
  context: ['var(--accent-soft)', 'var(--accent-hover)'], skills: ['var(--bg-subtle)', 'var(--ink)'],
  security: ['var(--partial-soft)', 'var(--partial)'], harness: ['var(--bg-subtle)', 'var(--ink)'],
  browser: ['var(--connected-soft)', 'var(--connected)'], mcp: ['var(--bg-subtle)', 'var(--ink)'],
};
export const isToolCategory = (c: unknown): c is ToolCategory => typeof c === 'string' && Object.hasOwn(TOOL_CATEGORIES, c);

export const AGENTS = ['Claude Code', 'Codex', 'Cursor', 'OpenCode', 'Pi', 'Gemini CLI', 'Muse Code', 'Any MCP client', 'Other'] as const;

/** One listing per link: `github.com/owner/repo` for GitHub, else host + path, lowercased, no www, query or trailing slash. */
export function linkKey(link: string): string | null {
  let u: URL;
  try { u = new URL(link.trim()); } catch { return null; }
  if (u.protocol !== 'https:') return null;
  const host = u.hostname.toLowerCase().replace(/^www\./, '');
  const parts = u.pathname.split('/').filter(Boolean);
  if (host === 'github.com') return parts.length >= 2 ? `github.com/${parts[0]}/${parts[1].replace(/\.git$/, '')}`.toLowerCase() : null;
  return `${host}/${parts.join('/')}`.replace(/\/$/, '').toLowerCase();
}

/** `owner/repo` for a GitHub link, else null. */
export function githubRepo(link: string) {
  if (!linkKey(link)?.startsWith('github.com/')) return null;
  const [owner, repo] = new URL(link.trim()).pathname.split('/').filter(Boolean);
  return `${owner}/${repo.replace(/\.git$/, '')}`;
}

/** URL-safe id from a name: lowercase letters, digits and single hyphens. */
export const slug = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'tool';

export type ToolSeed = { id: string; name: string; link: string; cat: ToolCategory; summary: string; works: string[]; license: string; install: string };
/** Listed from the start, added by the site owner. Summaries and install commands come from each project's README. */
export const TOOL_SEED: ToolSeed[] = [
  { id: 'graphify', name: 'Graphify', link: 'https://github.com/Graphify-Labs/graphify', cat: 'context', license: 'Apache-2.0 and MIT',
    summary: 'Turns your codebase, docs and schemas into a knowledge graph your agent queries instead of grepping raw files.',
    works: ['Claude Code', 'Codex', 'Cursor', 'Gemini CLI'], install: 'uv tool install graphifyy\ngraphify install' },
  { id: 'harness2', name: 'Harness²', link: 'https://github.com/google-research/harness2', cat: 'harness', license: 'Apache-2.0',
    summary: 'Improves the prompts, tools, memory and skills around a fixed model by testing harness edits on your own task.',
    works: ['OpenCode', 'Codex'], install: "uv venv --python 3.12 .venv\nsource .venv/bin/activate\nuv pip install -e '.[render]'" },
  { id: 'rea', name: 'REA', link: 'https://github.com/morluto/rea', cat: 'security', license: 'MIT',
    summary: 'MCP server that lets agents reverse engineer binaries, Electron apps, .NET assemblies and websites, with evidence.',
    works: ['Any MCP client'], install: 'npx rea-agents setup' },
  { id: 'openmuse', name: 'OpenMuse', link: 'https://github.com/CopilotKit/openmuse', cat: 'browser', license: 'MIT',
    summary: 'Personal agent app with a persistent browser, an optional isolated terminal and file access. Alpha.',
    works: ['Other'], install: 'git clone https://github.com/CopilotKit/OpenMuse.git openmuse\ncd openmuse\npnpm install --frozen-lockfile\ncp .env.example .env\npnpm dev' },
  { id: 'superpowers', name: 'Superpowers', link: 'https://github.com/obra/superpowers', cat: 'skills', license: '',
    summary: 'Brainstorm, plan, test first and review: a full development process for your agent, as skills.',
    works: ['Claude Code', 'Codex', 'Cursor', 'OpenCode', 'Pi', 'Gemini CLI'], install: '/plugin install superpowers@claude-plugins-official' },
  { id: 'ponytail', name: 'Ponytail', link: 'https://github.com/DietrichGebert/ponytail', cat: 'tokens', license: '',
    summary: 'Makes the agent check what already exists before writing code. Less code, fewer tokens.',
    works: ['Claude Code', 'Codex', 'OpenCode', 'Pi', 'Gemini CLI', 'Cursor'], install: '/plugin marketplace add DietrichGebert/ponytail\n/plugin install ponytail@ponytail' },
  { id: 'security-audit', name: 'Security audit', link: 'https://github.com/cloudflare/security-audit-skill', cat: 'security', license: 'MIT',
    summary: 'Multi-phase audit from Cloudflare where a second agent tries to disprove every finding before you see it.',
    works: ['Claude Code', 'Codex'], install: 'npx skills add https://github.com/cloudflare/security-audit-skill --skill security-audit' },
  { id: 'anthropic-skills', name: 'Anthropic skills', link: 'https://github.com/anthropics/skills', cat: 'product', license: '',
    summary: 'Official document, design and web-testing skills, plus a template for writing your own.',
    works: ['Claude Code'], install: '/plugin marketplace add anthropics/skills\n/plugin install document-skills@anthropic-agent-skills' },
  { id: 'karpathy-guidelines', name: 'Karpathy guidelines', link: 'https://github.com/forrestchang/andrej-karpathy-skills', cat: 'skills', license: 'MIT',
    summary: 'Four rules in one CLAUDE.md: think first, keep it simple, change only what you must, define done.',
    works: ['Claude Code', 'Cursor'], install: '/plugin marketplace add forrestchang/andrej-karpathy-skills\n/plugin install andrej-karpathy-skills@karpathy-skills' },
];
/** Handle credited on the seeded tools when that profile exists. */
export const SEED_HANDLE = 'piash';

export type ToolSort = 'top' | 'new';
/** Top: most votes, then newest. New: newest first. Ties end on the id so the order is stable. */
export function toolOrder<T extends { id: string; votes: number; createdAt: string }>(rows: T[], sort: ToolSort): T[] {
  return [...rows].sort((a, b) =>
    (sort === 'top' ? b.votes - a.votes : 0) || b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id));
}
