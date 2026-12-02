import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import {
  generateAmericanoSchedule,
  computeDoublesStandings,
  generateMexicanoNextRound,
  generateBergerRoundRobin,
  generateSwissNextRound,
} from '../dist/index.mjs';

const require = createRequire(import.meta.url);
const cjsPkg = require('../dist/index.cjs');

test('Whist(8) exact Padel Americano: 8 players on 2 courts over 7 rounds has 0 repeat partners and exact 2x opponents', () => {
  const players = ['Ana', 'Bruno', 'Carlos', 'Diana', 'Elena', 'Fabio', 'Gabi', 'Hugo'];
  const schedule = generateAmericanoSchedule(players, { courts: 2, rounds: 7, pointsPerMatch: 24 });

  assert.equal(schedule.matches.length, 14);
  assert.equal(schedule.byes.length, 0);

  const partnerValues = Object.values(schedule.partnerMatrix);
  const opponentValues = Object.values(schedule.opponentMatrix);

  // C(8,2) = 28 unique pairs! Every pair partners 1x and opposes 2x.
  assert.equal(partnerValues.length, 28);
  assert.ok(partnerValues.every((v) => v === 1), 'Every pair must partner exactly once');
  assert.equal(opponentValues.length, 28);
  assert.ok(opponentValues.every((v) => v === 2), 'Every pair must oppose exactly twice');
});

test('10 players on 2 courts rotates sit-out byes fairly within +/- 1 without back-to-back rests', () => {
  const players = Array.from({ length: 10 }, (_, i) => `Player ${i + 1}`);
  const schedule = generateAmericanoSchedule(players, { courts: 2, rounds: 10 });

  assert.equal(schedule.byes.length, 10);
  const counts = new Map();
  let prevRest = new Set();
  for (const b of schedule.byes) {
    assert.equal(b.restingPlayerIds.length, 2);
    for (const id of b.restingPlayerIds) {
      assert.equal(prevRest.has(id), false, `Player ${id} rested back-to-back`);
      counts.set(id, (counts.get(id) || 0) + 1);
    }
    prevRest = new Set(b.restingPlayerIds);
  }
  for (const c of counts.values()) {
    assert.equal(c, 2, 'Each of the 10 players rests exactly twice over 10 rounds');
  }
});

test('Padel Mexicano standings & dynamic #1&#3 vs #2&#4 next-round pod pairing', () => {
  const players = ['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8'];
  const r1 = generateAmericanoSchedule(players, { courts: 2, rounds: 1 });
  r1.matches[0].scoreA = 18;
  r1.matches[0].scoreB = 6;
  r1.matches[1].scoreA = 14;
  r1.matches[1].scoreB = 10;

  const standings = computeDoublesStandings(players, r1.matches, r1.byes);
  assert.equal(standings[0].pointsFor, 18);
  assert.equal(standings[7].pointsFor, 6);

  const r2 = generateMexicanoNextRound(standings, { roundNumber: 2, courts: 2, podPairing: '1-3-vs-2-4' });
  assert.equal(r2.matches.length, 2);
  assert.deepEqual(r2.matches[0].teamA, [standings[0].playerId, standings[2].playerId]);
  assert.deepEqual(r2.matches[0].teamB, [standings[1].playerId, standings[3].playerId]);
});

test('Berger Circle Round-Robin handles odd team count (5 teams = 5 rounds, 10 matches, 1 bye each)', () => {
  const rr = generateBergerRoundRobin(['T1', 'T2', 'T3', 'T4', 'T5']);
  assert.equal(rr.matches.length, 10);
  assert.equal(rr.byes.length, 5);
});

test('Swiss pairing avoids repeat opponents via backtracking and CJS export matches ESM', () => {
  assert.equal(typeof cjsPkg.generateAmericanoSchedule, 'function');
  const ids = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'];
  const r1 = generateSwissNextRound(ids, [], [], { roundNumber: 1 });
  const r2 = generateSwissNextRound(ids, r1.matches, [], { roundNumber: 2 });
  const r1Keys = new Set(r1.matches.map((m) => [m.homeId, m.awayId].sort().join('|')));
  for (const m of r2.matches) {
    const k = [m.homeId, m.awayId].sort().join('|');
    assert.equal(r1Keys.has(k), false, `Repeat matchup ${k} found in Swiss Round 2`);
  }
});
