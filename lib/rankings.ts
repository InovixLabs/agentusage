// Rankings rules shared by the API, the pages and the tests. Framework-free.
// Two signals per entry: community votes (one per category per account per UTC month) and usage share from reported tokens.

export type EntryKind = 'model' | 'tool';
export type Category = 'paid' | 'open' | 'value' | 'tool';
export type Weights = 'proprietary' | 'open';
export type ToolKind = 'cli' | 'editor' | 'router';

export const CATEGORIES: Record<Category, { label: string; title: string; desc: string; kind: EntryKind }> = {
  paid: { label: 'Best paid', title: 'Best paid model', desc: 'Closed models people recommend for coding, paid per token or by subscription.', kind: 'model' },
  open: { label: 'Best open source', title: 'Best open source', desc: 'Open-weight models you can run yourself or through any provider.', kind: 'model' },
  value: { label: 'Best value', title: 'Best value', desc: 'The most capability per dollar, open or closed.', kind: 'model' },
  tool: { label: 'Best coding tool', title: 'Best coding tool', desc: 'The agent or CLI builders reach for first.', kind: 'tool' },
};
export const MODEL_CATEGORIES: Category[] = ['paid', 'open', 'value'];
export const TOOL_KIND: Record<ToolKind, string> = { cli: 'CLI', editor: 'Editor', router: 'Router' };

/** Whether an entry can receive votes in a category. */
export function inCategory(e: { kind: EntryKind; weights?: Weights | null }, c: Category): boolean {
  if (c === 'tool') return e.kind === 'tool';
  if (e.kind !== 'model') return false;
  return c === 'value' || (c === 'paid' ? e.weights === 'proprietary' : e.weights === 'open');
}

/** The UTC month votes count towards, e.g. "2026-10". */
export const monthKey = (d = new Date()) => d.toISOString().slice(0, 7);

/** Duplicate key for names: "GPT  Sol 6.1" and "gpt-sol-6.1" collide. */
export const nameKey = (name: string) => name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '');

/**
 * A raw model id from the collector, reduced to compare with an entry's aliases:
 * "qwen/qwen3.5-9b" → "qwen3-5-9b", "glm-5.2:cloud" → "glm-5-2", "claude-opus-4-8-thinking-high" → "claude-opus-4-8",
 * "claude-haiku-4-5-20251001" → "claude-haiku-4-5", "cursor-grok-4.6-high-fast" → "grok-4-6".
 */
export function modelKey(model: string): string {
  return model.toLowerCase()
    .replace(/^.*\//, '').replace(/:.*$/, '').replace(/^cursor-/, '')
    .replace(/-thinking.*$/, '').replace(/-(\d{8})$/, '')
    .replace(/(-(high|low|medium|xhigh|fast|max))+$/, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

/** Entries every board starts with, matched to model ids people already report. Added by "Agent Usage". */
export type SeedEntry = { id: string; kind: EntryKind; name: string; maker: string; weights?: Weights; toolKind?: ToolKind; openSource?: boolean; aliases?: string[]; provider?: string; link: string };
const m = (id: string, name: string, maker: string, weights: Weights, link: string, aliases = [id]): SeedEntry => ({ id, kind: 'model', name, maker, weights, aliases, link });
const t = (id: string, name: string, maker: string, toolKind: ToolKind, openSource: boolean, provider: string | undefined, link: string): SeedEntry => ({ id, kind: 'tool', name, maker, toolKind, openSource, provider, link });

export const SEED: SeedEntry[] = [
  m('claude-opus-5-5', 'Claude Opus 5.5', 'Anthropic', 'proprietary', 'https://www.anthropic.com/claude'),
  m('claude-opus-5', 'Claude Opus 5', 'Anthropic', 'proprietary', 'https://www.anthropic.com/claude'),
  m('claude-sonnet-5-5', 'Claude Sonnet 5.5', 'Anthropic', 'proprietary', 'https://www.anthropic.com/claude'),
  m('claude-sonnet-5', 'Claude Sonnet 5', 'Anthropic', 'proprietary', 'https://www.anthropic.com/claude'),
  m('claude-fable-5-2', 'Claude Fable 5.2', 'Anthropic', 'proprietary', 'https://www.anthropic.com/claude'),
  m('claude-fable-5-1', 'Claude Fable 5.1', 'Anthropic', 'proprietary', 'https://www.anthropic.com/claude'),
  m('claude-haiku-5-5', 'Claude Haiku 5.5', 'Anthropic', 'proprietary', 'https://www.anthropic.com/claude'),
  m('claude-opus-4-8', 'Claude Opus 4.8', 'Anthropic', 'proprietary', 'https://www.anthropic.com/claude'),
  m('gpt-6-3-astra', 'GPT-6.3 Astra', 'OpenAI', 'proprietary', 'https://openai.com'),
  m('gpt-6-2-sol', 'GPT-6.2 Sol', 'OpenAI', 'proprietary', 'https://openai.com'),
  m('gpt-6-1-sol', 'GPT-6.1 Sol', 'OpenAI', 'proprietary', 'https://openai.com'),
  m('gpt-6-astra', 'GPT-6 Astra', 'OpenAI', 'proprietary', 'https://openai.com'),
  m('gpt-5-6-sol', 'GPT-5.6 Sol', 'OpenAI', 'proprietary', 'https://openai.com'),
  m('gemini-4-argon', 'Gemini 4 Argon', 'Google', 'proprietary', 'https://deepmind.google/models/gemini/'),
  m('grok-4-6', 'Grok 4.6', 'xAI', 'proprietary', 'https://x.ai'),
  m('composer-2-5', 'Composer 2.5', 'Cursor', 'proprietary', 'https://cursor.com'),
  m('glm-5-2', 'GLM-5.2', 'Z.ai', 'open', 'https://z.ai'),
  m('kimi-k2-7-code', 'Kimi K2.7 Code', 'Moonshot AI', 'open', 'https://www.kimi.com'),
  m('kimi-k2-6', 'Kimi K2.6', 'Moonshot AI', 'open', 'https://www.kimi.com'),
  m('minimax-m3', 'MiniMax M3', 'MiniMax', 'open', 'https://www.minimax.io'),
  m('deepseek-v4-pro', 'DeepSeek V4 Pro', 'DeepSeek', 'open', 'https://www.deepseek.com'),
  m('qwen4', 'Qwen4', 'Alibaba', 'open', 'https://qwen.ai'),
  m('qwen3-5', 'Qwen3.5', 'Alibaba', 'open', 'https://qwen.ai', ['qwen3-5', 'qwen3-5-9b']),
  t('claude-code', 'Claude Code', 'Anthropic', 'cli', false, 'claude', 'https://www.anthropic.com/claude-code'),
  t('codex-cli', 'Codex CLI', 'OpenAI', 'cli', true, 'codex', 'https://github.com/openai/codex'),
  t('cursor', 'Cursor', 'Anysphere', 'editor', false, 'cursor', 'https://cursor.com'),
  t('opencode', 'OpenCode', 'SST', 'cli', true, 'opencode', 'https://opencode.ai'),
  t('pi', 'Pi', 'Pi', 'cli', true, 'pi', 'https://github.com/badlogic/pi-mono'),
  t('gemini-cli', 'Gemini CLI', 'Google', 'cli', true, 'gemini', 'https://github.com/google-gemini/gemini-cli'),
  t('muse-code', 'Muse Code', 'Muse', 'cli', false, 'muse', 'https://muse.dev'),
  t('openrouter', 'OpenRouter', 'OpenRouter', 'router', false, undefined, 'https://openrouter.ai'),
];

/** Display name for a raw model id: the seed entry's name when one matches ("claude-fable-5-2" → "Claude Fable 5.2"), else the id. */
export function modelName(model: string): string {
  const k = modelKey(model);
  return SEED.find((e) => e.kind === 'model' && e.aliases?.includes(k))?.name ?? model;
}

/** Rank: votes first, then usage share, then name, so a board with no votes yet still reads as real usage. */
export function rankOrder<T extends { votes: number; share: number; name: string }>(rows: T[], by: 'votes' | 'usage'): T[] {
  return [...rows].sort((a, b) =>
    by === 'usage'
      ? b.share - a.share || b.votes - a.votes || a.name.localeCompare(b.name)
      : b.votes - a.votes || b.share - a.share || a.name.localeCompare(b.name));
}

/** "$2.50" for 2.5; null stays null. */
export const usd = (n: number | null | undefined) => (n == null ? null : `$${n < 1 ? n.toFixed(2) : n.toFixed(2).replace(/\.00$/, '')}`);
