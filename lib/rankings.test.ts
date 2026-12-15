import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inCategory, modelKey, modelName, monthKey, nameKey, rankOrder, SEED, usd } from './rankings.ts';

test('model ids from every collector map to one key', () => {
  const cases: [string, string][] = [
    ['claude-opus-5-5', 'claude-opus-5-5'],
    ['claude-opus-4-8-thinking-high', 'claude-opus-4-8'],
    ['claude-haiku-4-5-20251001', 'claude-haiku-4-5'],
    ['glm-5.2:cloud', 'glm-5-2'],
    ['qwen/qwen3.5-9b', 'qwen3-5-9b'],
    ['cursor-grok-4.6-high-fast', 'grok-4-6'],
    ['gpt-6.1-sol', 'gpt-6-1-sol'],
    ['composer-2.5-fast', 'composer-2-5'],
  ];
  for (const [raw, key] of cases) assert.equal(modelKey(raw), key, raw);
});

test('seed: unique ids, names and aliases; every model alias is already a model key', () => {
  assert.equal(new Set(SEED.map((s) => s.id)).size, SEED.length);
  assert.equal(new Set(SEED.map((s) => `${s.kind}:${nameKey(s.name)}`)).size, SEED.length);
  const aliases = SEED.flatMap((s) => s.aliases ?? []);
  assert.equal(new Set(aliases).size, aliases.length);
  for (const a of aliases) assert.equal(modelKey(a), a);
});

test('categories: paid and open split by weights, value takes any model, tools only tools', () => {
  const paid = { kind: 'model' as const, weights: 'proprietary' as const };
  const open = { kind: 'model' as const, weights: 'open' as const };
  const tool = { kind: 'tool' as const };
  assert.deepEqual([inCategory(paid, 'paid'), inCategory(paid, 'open'), inCategory(paid, 'value'), inCategory(paid, 'tool')], [true, false, true, false]);
  assert.deepEqual([inCategory(open, 'paid'), inCategory(open, 'open'), inCategory(open, 'value')], [false, true, true]);
  assert.deepEqual([inCategory(tool, 'tool'), inCategory(tool, 'value')], [true, false]);
});

test('ranking: votes first, usage breaks ties, so a board with no votes reads as real usage', () => {
  const rows = [
    { name: 'B', votes: 0, share: 0.5 }, { name: 'A', votes: 0, share: 0.5 }, { name: 'C', votes: 2, share: 0.1 }, { name: 'D', votes: 0, share: 0.9 },
  ];
  assert.deepEqual(rankOrder(rows, 'votes').map((r) => r.name), ['C', 'D', 'A', 'B']);
  assert.deepEqual(rankOrder(rows, 'usage').map((r) => r.name), ['D', 'A', 'B', 'C']);
});

test('names collide regardless of spacing and punctuation; months are UTC', () => {
  assert.equal(nameKey('GPT  Sol 6.1'), nameKey('gpt-sol-6.1'));
  assert.equal(monthKey(new Date('2026-10-31T23:59:59Z')), '2026-10');
  assert.equal(usd(0.28), '$0.28');
  assert.equal(usd(25), '$25');
  assert.equal(usd(null), null);
});

test('model names: seed names for known ids, the raw id otherwise', () => {
  assert.equal(modelName('claude-fable-5-2'), 'Claude Fable 5.2');
  assert.equal(modelName('claude-opus-4-8-thinking-high'), 'Claude Opus 4.8');
  assert.equal(modelName('glm-5.2:cloud'), 'GLM-5.2');
  assert.equal(modelName('gpt-6.3-astra'), 'GPT-6.3 Astra');
  assert.equal(modelName('qwen4:35b-a3b'), 'Qwen4');
  assert.equal(modelName('some-new-model-9'), 'some-new-model-9');
  assert.equal(modelName(''), '');
});
