import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fmtLitres, litres, priceKey, summarize, usageOf, usd } from './usage-value.ts';

const rec = (o: object) => ({ provider: 'claude', model: 'claude-opus-5-5', input: 0, cached: 0, output: 0, ...o });

test('usageOf splits cache writes out of input and marks old records as unsplit', () => {
  const [u] = usageOf([rec({ input: 1_000, cacheWrite: 800, cached: 10_000, output: 50 }), rec({ input: 500 })]);
  assert.deepEqual([u.input, u.cacheWrite, u.cached, u.output, u.unsplit], [700, 800, 10_000, 50, 500]);
  // Codex has no cache writes, so a record without the field is not "unsplit".
  assert.equal(usageOf([rec({ provider: 'codex', model: 'gpt-6.1-sol', input: 9 })])[0].unsplit, 0);
});

test('summarize prices at list rates, counts cache savings, skips unpriced models', () => {
  const rows = usageOf([
    rec({ input: 2e6 + 1e6, cacheWrite: 1e6, cached: 100e6, output: 1e6 }), // Opus 5.5: $4 / $5 / $0.20 / $20
    rec({ provider: 'codex', model: 'gpt-6.1-sol', input: 1e6, cached: 5e6, output: 1e6 }),
  ]);
  const s = summarize(rows);
  assert.equal(s.usd, 2 * 4 + 5 + 100 * 0.2 + 20); // 53
  assert.equal(s.saved, 100 * (4 - 0.2));
  assert.deepEqual(s.unpriced, ['gpt-6.1-sol']);
  // A custom rate fills the gap; a partial override keeps the list price for the rest.
  const c = summarize(rows, { 'gpt-6-1-sol': { input: 1, cacheRead: 0.1, output: 8 }, 'claude-opus-5-5': { output: 10 } });
  assert.equal(c.unpriced.length, 0);
  assert.ok(c.anyCustom);
  assert.equal(Math.round(c.usd * 100) / 100, 2 * 4 + 5 + 20 + 10 + (1 + 0.5 + 8));
});

test('priceKey matches Claude Code context suffixes and dated ids', () => {
  assert.equal(priceKey('claude-opus-5-5[1m]'), 'claude-opus-5-5');
  assert.equal(priceKey('claude-haiku-4-5-20251001'), 'claude-haiku-4-5');
});

test('water weights cached reads far below output and formats litres', () => {
  const t = { input: 0, cacheWrite: 0, cacheRead: 0, output: 1e6 };
  assert.equal(litres(t, 'power'), 34); // 1M output tokens × 34 mL per 1K = 34 L
  assert.equal(litres({ ...t, output: 0, cacheRead: 1e6 }, 'power'), 0.34);
  assert.equal(fmtLitres(2742.4), '2,740 L');
  assert.equal(usd(53), '$53.00');
  assert.equal(usd(1409.4), '$1,409');
});

test('share card fits its frame with value and water lines on', async () => {
  const { snapshot } = await import('./data.ts');
  const st = { total: 1, rankGlobal: 3, rankCountry: 1, active: '2 of 3 days', periodArg: '2026-11', value: '$400', water: '804 L',
    models: [['a', 4], ['b', 3], ['c', 2], ['d', 1]] as [string, number][] };
  for (const style of ['terminal', 'json'] as const) for (const size of ['landscape', 'square'] as const) {
    const { lines } = snapshot({ style, size, theme: 'dark', frame: 'indigo', period: 'month', rank: true, models: true, country: true, value: true, water: true }, 'X', 'BD', st);
    assert.ok(lines.length <= (size === 'landscape' ? 11 : 15), `${style}/${size}: ${lines.length} lines`);
  }
});

test('water board ranks by water per token, lowest first, above the minimum', async () => {
  const { board } = await import('./data.ts');
  const dev = (id: string, t: number, oe: number) => ({ id, name: id, country: 'BD', sync: '', u: { 'claude|claude-opus': t }, w: { 'claude|claude-opus': oe } });
  const devs = [dev('heavy', 900e6, 90e6), dev('lean', 200e6, 4e6), dev('tiny', 1e6, 1)];
  const f = { period: 'month' as const, country: '', provider: '' as const, model: '' };
  assert.deepEqual(board(f, devs).map((r) => r.name), ['heavy', 'lean', 'tiny']);
  assert.deepEqual(board({ ...f, metric: 'water' }, devs).map((r) => r.name), ['lean', 'heavy']);
});

test('water is shown as a range across the three methods', async () => {
  const { waterRange, fmtLitresRange } = await import('./usage-value.ts');
  const r = waterRange(97.6e6); // ≈ the share-card example: 6.17B tokens, cache-heavy
  assert.equal(Math.round(r.lo), 63);
  assert.equal(Math.round(r.hi), 10980);
  assert.equal(fmtLitresRange(r), '63–10,980 L');
});
