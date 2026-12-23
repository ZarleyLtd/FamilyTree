import test from 'node:test';
import assert from 'node:assert/strict';
import { findPairs, isPossibleMatch, pairKey } from '../supabase/functions/familytree-api/dupes.ts';
import { checkTree } from '../supabase/functions/familytree-api/quality.ts';

const p = (id, givenNames, surname, x = {}) => ({ id, givenNames, surname, sex: 'U', ...x });

test('likely matches: spelling, initials, nicknames, accents and maiden names', () => {
  assert.ok(isPossibleMatch(p(1, 'Bridget', 'Nolan'), p(2, 'Bridgit', 'Nolan')));
  assert.ok(isPossibleMatch(p(1, 'Tom', 'Nolan'), p(2, 'Thomas', 'Nolan')));
  assert.ok(isPossibleMatch(p(1, 'J', 'Nolan'), p(2, 'John', 'Nolan')));
  assert.ok(isPossibleMatch(p(1, 'Catherine', 'Nolan', { nickname: 'Kitty' }), p(2, 'Kitty', 'Nolan')));
  assert.ok(isPossibleMatch(p(1, 'Seán', 'Ó Néill'), p(2, 'Sean', 'O\'Neill')));
  assert.ok(isPossibleMatch(p(1, 'Mary', 'Walsh', { birthSurname: 'Nolan' }), p(2, 'Mary', 'Nolan')));
});

test('not matches: other names, sexes or lifetimes', () => {
  assert.ok(!isPossibleMatch(p(1, 'Mary', 'Nolan'), p(2, 'Anne', 'Nolan')));
  assert.ok(!isPossibleMatch(p(1, 'Mary', 'Nolan'), p(2, 'Mary', 'Walsh')));
  assert.ok(!isPossibleMatch(p(1, 'Mary', 'Nolan'), p(2, 'Mary', '')));
  assert.ok(!isPossibleMatch(p(1, 'Unknown', 'Nolan'), p(2, 'Unknown', 'Nolan')));
  assert.ok(!isPossibleMatch(p(1, 'Pat', 'Nolan', { sex: 'M' }), p(2, 'Pat', 'Nolan', { sex: 'F' })));
  assert.ok(!isPossibleMatch(p(1, 'Pat', 'Nolan', { birthYear: 1900 }), p(2, 'Pat', 'Nolan', { birthYear: 1903 })));
  assert.ok(!isPossibleMatch(p(1, 'Pat', 'Nolan', { deathYear: 1890 }), p(2, 'Pat', 'Nolan', { birthYear: 1900 })));
});

test('pairs leave out relatives and dismissed pairs, and put dated ones first', () => {
  const list = [p('a', 'Pat', 'Nolan'), p('b', 'Pat', 'Nolan', { birthYear: 1900 }), p('c', 'Pat', 'Nolan', { birthYear: 1901 })];
  const none = () => false;
  const all = findPairs(list, new Set(), none);
  assert.equal(all.length, 3);
  assert.deepEqual([all[0].a.id, all[0].b.id, all[0].sure], ['b', 'c', true]);
  assert.equal(findPairs(list, new Set([pairKey('b', 'a')]), none).length, 2);
  assert.equal(findPairs(list, new Set(), (x, y) => x === 'a' || y === 'a').length, 1);
});

const q = (id, x = {}) => ({
  id, sex: 'M', living: false, birthYear: 1900, deathYear: 1970,
  fatherId: null, motherId: null, parentIds: ['x'], birthParentIds: [], linked: true, ...x
});
const keys = (people) => checkTree(people).map((g) => g.key);

test('checks: a tidy person raises nothing', () => {
  assert.deepEqual(keys([q('a')]), []);
});

test('checks: dates that can\'t be right', () => {
  assert.deepEqual(keys([q('a', { deathYear: 1890 })]), ['diedBeforeBorn']);
  assert.deepEqual(keys([q('a', { deathYear: 2015 })]), ['tooOld']);
  const child = { motherId: 'm', birthParentIds: ['m'] };
  const mum = (x) => q('m', { sex: 'F', ...x });
  assert.deepEqual(keys([q('a', child), mum({ birthYear: 1910, deathYear: 1980 })]), ['bornBeforeParent']);
  assert.deepEqual(keys([q('a', child), mum({ birthYear: 1890 })]), ['youngParent']);
  assert.deepEqual(keys([q('a', child), mum({ birthYear: 1840, deathYear: 1910 })]), ['oldMother']);
  assert.deepEqual(keys([q('a', child), mum({ birthYear: 1870, deathYear: 1899 })]), ['bornAfterParentDied']);
});

test('checks: a father can die the year before, and step-parents can be any age', () => {
  assert.deepEqual(keys([q('a', { birthParentIds: ['f'] }), q('f', { birthYear: 1870, deathYear: 1899 })]), []);
  assert.deepEqual(keys([q('a', { parentIds: ['s'] }), q('s', { birthYear: 1895 })]), []);
});

test('checks: gaps, with the living not asked for a death date', () => {
  assert.deepEqual(
    keys([q('a', { sex: 'U', birthYear: null, deathYear: null, parentIds: [], linked: false })]),
    ['alone', 'noBirth', 'noDeath', 'noSex']
  );
  assert.deepEqual(keys([q('a', { living: true, deathYear: null })]), []);
  assert.deepEqual(keys([q('a', { parentIds: [] })]), ['noParents']);
});
