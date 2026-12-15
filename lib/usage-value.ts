// API value (what reported tokens would cost at published per-token prices) and an estimate of the water
// behind them. Framework-free: the server, the pages and the browser's rate editor all compute with this file.
import { modelKey } from './rankings.ts';

/** US$ per 1M tokens. */
export type Rates = { input: number; cacheWrite: number; cacheRead: number; output: number };
export type RateKey = keyof Rates;
/** Someone's own rates, keyed by priceKey(model); a missing field falls back to the list price. */
export type CustomRates = Record<string, Partial<Rates>>;

/**
 * One tool + model over a period. `input` is fresh input only; `cacheWrite` is tokens written to the prompt cache;
 * `cached` is cache reads. `unsplit` counts input from records whose collector didn't report cache writes
 * separately (CLI before 0.7), so their cache writes are still inside `input` and get priced as input.
 */
export type Usage = { provider: string; model: string; input: number; cacheWrite: number; cached: number; output: number; unsplit: number };

/** Tools whose logs record cache writes; before CLI 0.7 these were folded into input. Codex, Gemini and Muse have none. */
export const WRITES_CACHE = new Set(['claude', 'pi', 'opencode']);

/** Fold daily records (input incl. cache writes, as stored) into one Usage per tool + model, biggest first. */
export function usageOf(recs: { provider: string; model: string; input: number; cached: number; output: number; cacheWrite?: number }[]): Usage[] {
  const by = new Map<string, Usage>();
  for (const r of recs) {
    const k = `${r.provider}|${r.model}`;
    const u = by.get(k) ?? { provider: r.provider, model: r.model, input: 0, cacheWrite: 0, cached: 0, output: 0, unsplit: 0 };
    const w = Math.min(r.cacheWrite ?? 0, r.input);
    u.input += r.input - w; u.cacheWrite += w; u.cached += r.cached; u.output += r.output;
    if (r.cacheWrite === undefined && WRITES_CACHE.has(r.provider)) u.unsplit += r.input;
    by.set(k, u);
  }
  return [...by.values()].sort((a, b) => tokensOf(b) - tokensOf(a));
}
export const tokensOf = (u: Usage) => u.input + u.cacheWrite + u.cached + u.output;

/** Strips Claude Code's context suffix (`claude-opus-5-5[1m]`) before the Rankings normaliser. */
export const priceKey = (model: string) => modelKey(model.replace(/\[[^\]]*\]/g, ''));

// Anthropic first-party list prices. Cache writes at the 5-minute rate (1.25× input); cache reads 0.1× input
// unless the model's published price says otherwise.
// ponytail: every cache write is priced at the 5-minute rate; Claude Code's 1-hour writes cost 2× input, so
// heavy 1-hour users read low. Split them in the collector if anyone asks.
const L = (input: number, output: number, cacheRead = input * 0.1): Rates => ({ input, cacheWrite: input * 1.25, cacheRead, output });
export const LIST_PRICES: Record<string, Rates> = {
  'claude-fable-5-2': L(8, 40, 0.2), 'claude-fable-5-1': L(10, 50), 'claude-fable-5': L(10, 50),
  'claude-opus-5-5': L(4, 20, 0.2), 'claude-opus-5': L(5, 25), 'claude-opus-4-8': L(5, 25), 'claude-opus-4-7': L(5, 25), 'claude-opus-4-6': L(5, 25),
  'claude-sonnet-5-5': L(2, 10, 0.1), 'claude-sonnet-5': L(2, 10), 'claude-sonnet-4-6': L(3, 15),
  'claude-haiku-5-5': L(0.1, 0.5), 'claude-haiku-4-5': L(1, 5),
};
export const PRICES_CHECKED = 'Nov 3, 2026';

/** The rates used for a model: list price with any of the person's own rates on top. */
export function ratesFor(model: string, custom: CustomRates = {}): { rates: Partial<Rates>; listed: boolean; custom: boolean } {
  const key = priceKey(model);
  const own = custom[key] ?? {};
  return { rates: { ...LIST_PRICES[key], ...own }, listed: key in LIST_PRICES, custom: Object.keys(own).length > 0 };
}

const PARTS: [keyof Usage, RateKey][] = [['input', 'input'], ['cacheWrite', 'cacheWrite'], ['cached', 'cacheRead'], ['output', 'output']];

/** US$ for each token kind, or null when a kind with tokens has no rate. */
export function valueOf(u: Usage, r: Partial<Rates>): Record<RateKey, number> | null {
  const out = { input: 0, cacheWrite: 0, cacheRead: 0, output: 0 };
  for (const [t, k] of PARTS) {
    const n = u[t] as number;
    if (!n) continue;
    const p = r[k];
    if (p === undefined || !Number.isFinite(p) || p < 0) return null;
    out[k] = (n * p) / 1e6;
  }
  return out;
}

export type Summary = {
  usd: number; saved: number; tokens: Record<RateKey, number>; cost: Record<RateKey, number>;
  rows: { u: Usage; usd: number | null; rates: Partial<Rates>; listed: boolean; custom: boolean }[];
  unpriced: string[]; unsplit: number; anyCustom: boolean;
};

/** Totals for a set of Usage rows. Rows without a full set of rates are left out of the dollars and listed in `unpriced`. */
export function summarize(rows: Usage[], custom: CustomRates = {}): Summary {
  const zero = () => ({ input: 0, cacheWrite: 0, cacheRead: 0, output: 0 });
  const s: Summary = { usd: 0, saved: 0, tokens: zero(), cost: zero(), rows: [], unpriced: [], unsplit: 0, anyCustom: false };
  for (const u of rows) {
    const { rates, listed, custom: own } = ratesFor(u.model, custom);
    const v = valueOf(u, rates);
    for (const [t, k] of PARTS) s.tokens[k] += u[t] as number;
    s.unsplit += u.unsplit;
    s.anyCustom ||= own;
    if (v) {
      for (const k of Object.keys(v) as RateKey[]) s.cost[k] += v[k];
      s.usd += v.input + v.cacheWrite + v.cacheRead + v.output;
      if (rates.input !== undefined && rates.cacheRead !== undefined) s.saved += (u.cached * (rates.input - rates.cacheRead)) / 1e6;
    } else s.unpriced.push(u.model);
    s.rows.push({ u, usd: v ? v.input + v.cacheWrite + v.cacheRead + v.output : null, rates, listed, custom: own });
  }
  return s;
}

// ---- water (method v1, 2026-11-29) ----
// Step 1: weight each token kind by compute, using Claude Opus 5.5's price ratios to output (providers price
// roughly by compute). Step 2: multiply by millilitres per output-equivalent token from a published study.
// ponytail: one figure for every model and region; the studies disagree by ~170×, so the UI always shows the range.
export const WATER_WEIGHTS: Record<RateKey, number> = { input: 0.2, cacheWrite: 0.25, cacheRead: 0.01, output: 1 };
export type WaterScope = 'cooling' | 'power' | 'lifecycle';
export const WATER_SCOPES: { id: WaterScope; label: string; mlPer1k: number; source: string; link?: string; derive: string; covers: string }[] = [
  { id: 'cooling', label: 'Data centre cooling', mlPer1k: 0.65, source: 'Google, 2025', link: 'https://arxiv.org/abs/2508.15734',
    derive: '0.26 mL per median Gemini prompt, over about 400 output-equivalent tokens', covers: 'Water evaporated to cool the chips, at the data centre only.' },
  { id: 'power', label: 'Cooling and power plants', mlPer1k: 34, source: 'Li et al., 2023', link: 'https://arxiv.org/abs/2304.03271',
    derive: '16.9 mL per GPT-3 response, over about 500 tokens', covers: 'Cooling plus the water power plants use to make the electricity.' },
  { id: 'lifecycle', label: 'Full lifecycle', mlPer1k: 112.5, source: 'Mistral AI, 2025',
    derive: '45 mL per 400-token response, as published', covers: 'All of the above plus a share of making the hardware and training the model.' },
];
export const DEFAULT_SCOPE: WaterScope = 'power';

export const outputEquivalent = (t: Record<RateKey, number>) =>
  (Object.keys(WATER_WEIGHTS) as RateKey[]).reduce((a, k) => a + t[k] * WATER_WEIGHTS[k], 0);
export const litresOf = (oe: number, scope: WaterScope = DEFAULT_SCOPE) => (oe / 1000) * WATER_SCOPES.find((s) => s.id === scope)!.mlPer1k / 1000;
export const litres = (t: Record<RateKey, number>, scope: WaterScope = DEFAULT_SCOPE) => litresOf(outputEquivalent(t), scope);
/** Estimated millilitres per million tokens: the water board's ranking figure. */
export const mlPerMillion = (oe: number, tokens: number, scope: WaterScope = DEFAULT_SCOPE) => (tokens > 0 ? litresOf(oe, scope) * 1e9 / tokens : 0);
/** Low and high estimates across the published methods. The UI shows this range, never one total: the studies differ ~170×. */
export function waterRange(oe: number) {
  const ls = WATER_SCOPES.map((s) => litresOf(oe, s.id));
  return { lo: Math.min(...ls), hi: Math.max(...ls) };
}
export const fmtLitresRange = ({ lo, hi }: { lo: number; hi: number }) => `${fmtLitres(lo).replace(/ L$/, '')}–${fmtLitres(hi)}`;
/** The range when one figure is all a layout fits a single number per side, e.g. "1–146" showers. */
export const fmtCountRange = (lo: number, hi: number) => {
  const r = (n: number) => (n < 10 ? n.toFixed(1).replace(/\.0$/, '') : Math.round(n).toLocaleString('en-US'));
  return `${r(lo)}–${r(hi)}`;
};
export const EQUIVALENTS = [
  { per: 75, what: 'showers', unit: '8 minutes, about 75 L' },
  { per: 0.25, what: 'glasses of water', unit: '250 mL each' },
  { per: 0.5, what: 'bottles of water', unit: '500 mL each' },
  { per: 2, what: 'days of drinking water', unit: 'one person, 2 L a day' },
] as const;

// ---- formatting ----
export function usd(n: number): string {
  const d = Math.abs(n) < 100 ? 2 : 0;
  return '$' + n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
}
export function fmtLitres(l: number): string {
  if (l < 10) return `${l.toFixed(1).replace(/\.0$/, '')} L`;
  if (l < 1000) return `${Math.round(l)} L`;
  if (l < 1e6) return `${(Math.round(l / 10) * 10).toLocaleString('en-US')} L`;
  return `${(l / 1e6).toFixed(1).replace(/\.0$/, '')}M L`;
}
export const fmtRate = (n: number | undefined) => (n === undefined ? '—' : '$' + (n < 1 ? n.toFixed(n < 0.1 ? 3 : 2) : Number.isInteger(n) ? String(n) : n.toFixed(2)));
