'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const logic = require('../public/game-logic');

test('roles by player count 4-10', () => {
  assert.deepEqual(logic.rolesForCount(4).sort(), ['Kallan', 'Mantri', 'Raja', 'Rani']);
  assert.ok(logic.rolesForCount(5).includes('Sipai'));
  assert.ok(logic.rolesForCount(6).includes('Senapathi'));
  assert.equal(logic.rolesForCount(7).filter((r) => r === 'Praja').length, 1);
  assert.equal(logic.rolesForCount(10).filter((r) => r === 'Praja').length, 4);
  for (let n = 4; n <= 10; n++) assert.equal(logic.rolesForCount(n).length, n);
  assert.throws(() => logic.rolesForCount(3));
  assert.throws(() => logic.rolesForCount(11));
});

test('guess allowance: 1 guess at 4-7, 2 at 8-10', () => {
  for (let n = 4; n <= 7; n++) assert.equal(logic.guessesAllowed(n), 1);
  for (let n = 8; n <= 10; n++) assert.equal(logic.guessesAllowed(n), 2);
});

test('scoring: caught 1st 600/0, caught 2nd 300/300, escape 0/600', () => {
  const players = [
    { id: 'a', role: 'Raja' }, { id: 'b', role: 'Rani' },
    { id: 'c', role: 'Mantri' }, { id: 'd', role: 'Kallan' },
    { id: 'e', role: 'Sipai' }, { id: 'f', role: 'Senapathi' },
    { id: 'g', role: 'Praja' },
  ];
  let pts = logic.scoreRound(players, { caughtOnGuess: 1 });
  assert.deepEqual([pts.a, pts.b, pts.c, pts.d, pts.e, pts.f, pts.g],
    [1000, 800, 600, 0, 400, 500, 300]);
  pts = logic.scoreRound(players, { caughtOnGuess: 2 });
  assert.equal(pts.c, 300); assert.equal(pts.d, 300);
  pts = logic.scoreRound(players, { caughtOnGuess: null });
  assert.equal(pts.c, 0); assert.equal(pts.d, 600);
});

test('shuffle keeps every role exactly once', () => {
  const roles = logic.rolesForCount(10);
  const shuffled = logic.shuffle(roles);
  assert.deepEqual(shuffled.slice().sort(), roles.slice().sort());
});
