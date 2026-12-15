import { test } from 'node:test';
import assert from 'node:assert/strict';
import { githubRepo, isToolCategory, linkKey, slug, TOOL_CATEGORIES, TOOL_SEED, toolOrder } from './toolkit.ts';

test('one listing per link, whatever form it is pasted in', () => {
  for (const l of ['https://github.com/obra/superpowers', 'https://www.github.com/Obra/Superpowers/', 'https://github.com/obra/superpowers.git', 'https://github.com/obra/superpowers/tree/main/skills?x=1'])
    assert.equal(linkKey(l), 'github.com/obra/superpowers', l);
  assert.equal(linkKey('https://www.example.com/tool/'), 'example.com/tool');
  assert.equal(linkKey('http://github.com/a/b'), null);
  assert.equal(linkKey('https://github.com/obra'), null);
  assert.equal(linkKey('not a link'), null);
  assert.equal(githubRepo('https://github.com/Graphify-Labs/graphify.git'), 'Graphify-Labs/graphify');
  assert.equal(githubRepo('https://example.com/a/b'), null);
});

test('seed: unique ids and links, valid categories, one-line summaries', () => {
  assert.equal(Object.keys(TOOL_CATEGORIES).length, 8);
  assert.equal(new Set(TOOL_SEED.map((t) => t.id)).size, TOOL_SEED.length);
  assert.equal(new Set(TOOL_SEED.map((t) => linkKey(t.link))).size, TOOL_SEED.length);
  for (const t of TOOL_SEED) {
    assert.ok(isToolCategory(t.cat), t.id);
    assert.ok(linkKey(t.link), t.id);
    assert.ok(t.summary.length >= 10 && t.summary.length <= 140, t.id);
    assert.notEqual(t.id, 'add');
  }
  assert.equal(isToolCategory('constructor'), false);
});

test('slugs and ordering', () => {
  assert.equal(slug('Harness²'), 'harness2');
  assert.equal(slug('  Ponytail!! '), 'ponytail');
  assert.equal(slug('***'), 'tool');
  const rows = [
    { id: 'a', votes: 1, createdAt: '2026-10-01' }, { id: 'b', votes: 5, createdAt: '2026-09-01' },
    { id: 'c', votes: 5, createdAt: '2026-10-05' }, { id: 'd', votes: 0, createdAt: '2026-10-09' },
  ];
  assert.deepEqual(toolOrder(rows, 'top').map((r) => r.id), ['c', 'b', 'a', 'd']);
  assert.deepEqual(toolOrder(rows, 'new').map((r) => r.id), ['d', 'c', 'a', 'b']);
});
