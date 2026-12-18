import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isProfession, PROFESSIONS, searchProfessions } from './professions.ts';

test('professions: every entry follows the format in lib/professions.ts', () => {
  const labels = new Set<string>();
  for (const [key, p] of Object.entries(PROFESSIONS)) {
    assert.match(key, /^[a-z0-9]+(-[a-z0-9]+)*$/, `${key}: key must be lowercase-kebab-case`);
    assert.ok(p.label.length > 0 && p.label.length <= 40, `${key}: label 1–40 characters`);
    assert.ok(!labels.has(p.label), `${key}: duplicate label`); labels.add(p.label);
    assert.match(p.icon, /^M[\d\s.,MLHVCSQTAZmlhvcsqtaz-]+$/, `${key}: icon must be a plain SVG path`);
    for (const n of p.icon.match(/\d+(\.\d+)?/g)!) assert.ok(Number(n) <= 16, `${key}: icon stays on the 16×16 grid`);
  }
  assert.equal(Object.keys(PROFESSIONS).at(-1), 'other');
});

test('professions: search and validation', () => {
  assert.deepEqual(searchProfessions('ux'), ['ui-ux-designer']);
  assert.ok(searchProfessions('sre').includes('devops-engineer'));
  assert.ok(searchProfessions('machine learning').includes('ml-engineer'));
  assert.equal(searchProfessions('').length, Object.keys(PROFESSIONS).length);
  assert.deepEqual(searchProfessions('zzz'), []);
  assert.ok(isProfession('designer'));
  assert.ok(!isProfession('constructor') && !isProfession('') && !isProfession(3));
});
