# padel-americano

Zero-dependency TypeScript & JavaScript tournament scheduling engine for **Padel Americano**, **Padel Mexicano**, **Pickleball Rotating Doubles**, **Berger Circle Round-Robin**, and **Swiss-system** pairings.

Built and battle-tested as the open scheduling core behind [**CourtBracket**](https://courtbracket.com) — try the interactive browser version with live courtside scoreboards and printable PDF/CSV sheets:

- [**Padel Americano & Mexicano Generator**](https://courtbracket.com/padel-americano-generator) (4 to 32 players, 1 to 8 courts)
- [**Pickleball Rotating Doubles Round-Robin**](https://courtbracket.com/pickleball-round-robin-generator)
- [**Swiss System Tournament Pairing Generator**](https://courtbracket.com/swiss-tournament-generator)

---

## Why `padel-americano`?

Most ad-hoc Americano scripts greedily shuffle players each round, quickly creating duplicate partnerships or unfair back-to-back sit-outs when player counts aren't divisible by 4.

`padel-americano` combines exact combinatorial design with multi-start local optimization:

- **Exact Cyclic `Whist(8)` Decomposition**: For the classic **8 players on 2 courts (7 rounds)** format, all $\binom{8}{2} = 28$ player pairs partner **1 time** and face each other as opponents **2 times** (`0` repeat partners, `0` variance).
- **Fair Sit-Out Rotation (`5, 6, 7, 9, 10, 11, 13...` players)**: Guarantees sit-out counts stay within $\pm 1$ across every participant while preventing back-to-back rest rounds whenever mathematically feasible.
- **Live Padel Mexicano Pod Pairing**: Dynamically groups players by live leaderboard rank (`#1..#4` on Court 1, `#5..#8` on Court 2) and pairs `#1 & #3 vs #2 & #4` (official Mexicano) or `#1 & #4 vs #2 & #3` (balanced court).
- **Standings + Buchholz Tiebreakers**: Computes individual points (`16 / 21 / 24 / 32`-point formats), point differential, W/D/L, and Buchholz opponent-strength scores.
- **Zero Dependencies, Dual ESM + CJS + TypeScript `.d.ts`**: Runs identically in Node.js, Cloudflare Workers, Deno, Bun, and modern browsers.

---

## Installation

```bash
npm install padel-americano
```

---

## Quick Start

### 1. Padel Americano / Pickleball Rotating Doubles

```ts
import {
  generateAmericanoSchedule,
  computeDoublesStandings,
} from 'padel-americano';

const players = [
  'Ana', 'Bruno', 'Carlos', 'Diana',
  'Elena', 'Fabio', 'Gabi', 'Hugo',
];

const schedule = generateAmericanoSchedule(players, {
  courts: 2,
  rounds: 7,
  pointsPerMatch: 24,
  startTime: '18:00',
  matchDurationMin: 15,
  breakMin: 3,
});

console.log(schedule.matches[0]);
// {
//   id: 'am-r1-c1',
//   round: 1,
//   court: 1,
//   timeSlot: '18:00',
//   teamA: ['p8', 'p1'],
//   teamB: ['p3', 'p7'],
//   scoreA: null,
//   scoreB: null
// }
```

### 2. Dynamic Padel Mexicano Next-Round Pairing

In Mexicano, Round 1 starts seeded or random via `generateAmericanoSchedule(players, { rounds: 1 })`, and every subsequent round pairs players dynamically from live standings:

```ts
import {
  generateAmericanoSchedule,
  computeDoublesStandings,
  generateMexicanoNextRound,
} from 'padel-americano';

const players = ['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8'];
const round1 = generateAmericanoSchedule(players, { courts: 2, rounds: 1 });

// Record Round 1 scores (24-point matches)
round1.matches[0].scoreA = 16;
round1.matches[0].scoreB = 8;
round1.matches[1].scoreA = 13;
round1.matches[1].scoreB = 11;

const standings = computeDoublesStandings(players, round1.matches, round1.byes);

// Generate Mexicano Round 2 (#1 & #3 vs #2 & #4 on each court)
const round2 = generateMexicanoNextRound(standings, {
  roundNumber: 2,
  courts: 2,
  podPairing: '1-3-vs-2-4',
  timeSlot: '18:20',
});
```

### 3. Berger Circle Round-Robin & Backtracking Swiss Pairing

```ts
import { generateBergerRoundRobin, generateSwissNextRound } from 'padel-americano';

// Singles / fixed-pairs Round-Robin (supports odd team counts with automatic byes)
const rr = generateBergerRoundRobin(['Club A', 'Club B', 'Club C', 'Club D', 'Club E'], {
  doubleRoundRobin: false,
  courts: 2,
});

// Swiss-system round pairing avoiding repeat matchups
const swissR2 = generateSwissNextRound(
  ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'],
  [{ homeId: 'p1', awayId: 'p4' }, { homeId: 'p2', awayId: 'p5' }, { homeId: 'p3', awayId: 'p6' }],
  [],
  { roundNumber: 2, courts: 3 }
);
```

---

## API Summary

| Function | Description |
| :--- | :--- |
| `generateAmericanoSchedule(players, options?)` | Generates multi-court rotating doubles rounds with fair sit-out byes and partner/opponent matrices. |
| `computeDoublesStandings(players, matches, byes?)` | Calculates ranked leaderboard with Points For, Point Diff, W/D/L, Byes, and Buchholz score. |
| `generateMexicanoNextRound(standings, options?)` | Pairs active players by current rank pods (`1-3-vs-2-4` or `1-4-vs-2-3`) with automatic sit-out rotation. |
| `generateBergerRoundRobin(participants, options?)` | Classic Berger circle table scheduler for singles or fixed teams (single or double leg). |
| `generateSwissNextRound(orderedIds, prevMatches, prevByes?, options?)` | Backtracking Swiss pairing that avoids repeat opponents and duplicate BYE assignments. |

---

## Live Web App & Printable Brackets

Need QR-shared live court scoring, TV leaderboard mode, or instant PDF/CSV schedules for your club night? Use the hosted web app at [**courtbracket.com**](https://courtbracket.com).

## License

MIT © [CourtBracket](https://courtbracket.com)


---

## Ready-to-Use Padel Americano Schedules (Printable & Zero-Repeat-Partner)

Need a schedule for club night right now without writing code? Copy any of the verified rotation tables below, or open the interactive browser version on [**CourtBracket**](https://courtbracket.com/padel-americano-generator?utm_source=github&utm_medium=readme) to add player names, print a clean PDF, cast a Live Clubhouse TV leaderboard, and let courts enter scores via 4-digit PIN QR code.

### 8 Players · 2 Courts · 7 Rounds (Exact `Whist(8)` — 0 Repeat Partners)

| Round | Court 1 | Court 2 |
| :---: | :---: | :---: |
| R1 | **P8 + P1** vs **P3 + P7** | **P2 + P4** vs **P5 + P6** |
| R2 | **P8 + P2** vs **P4 + P1** | **P3 + P5** vs **P6 + P7** |
| R3 | **P8 + P3** vs **P5 + P2** | **P4 + P6** vs **P7 + P1** |
| R4 | **P8 + P4** vs **P6 + P3** | **P5 + P7** vs **P1 + P2** |
| R5 | **P8 + P5** vs **P7 + P4** | **P6 + P1** vs **P2 + P3** |
| R6 | **P8 + P6** vs **P1 + P5** | **P7 + P2** vs **P3 + P4** |
| R7 | **P8 + P7** vs **P2 + P6** | **P1 + P3** vs **P4 + P5** |

👉 [**Open interactive 8-player Padel Americano sheet (Free forever)**](https://courtbracket.com/padel-americano/8-player?utm_source=github&utm_medium=readme)

### 12 Players · 3 Courts · 11 Rounds (Exact `66/66` — 0 Repeat Partners)

| Round | Court 1 | Court 2 | Court 3 |
| :---: | :---: | :---: | :---: |
| R1 | **P1 + P12** vs **P2 + P11** | **P3 + P10** vs **P4 + P9** | **P5 + P8** vs **P6 + P7** |
| R2 | **P2 + P12** vs **P3 + P1** | **P4 + P11** vs **P5 + P10** | **P6 + P9** vs **P7 + P8** |
| R3 | **P3 + P12** vs **P4 + P2** | **P5 + P1** vs **P6 + P11** | **P7 + P10** vs **P8 + P9** |
| R4 | **P4 + P12** vs **P5 + P3** | **P6 + P2** vs **P7 + P1** | **P8 + P11** vs **P9 + P10** |
| R5 | **P5 + P12** vs **P6 + P4** | **P7 + P3** vs **P8 + P2** | **P9 + P1** vs **P10 + P11** |
| R6 | **P6 + P12** vs **P7 + P5** | **P8 + P4** vs **P9 + P3** | **P10 + P2** vs **P11 + P1** |
| R7 | **P7 + P12** vs **P8 + P6** | **P9 + P5** vs **P10 + P4** | **P11 + P3** vs **P1 + P2** |
| R8 | **P8 + P12** vs **P9 + P7** | **P10 + P6** vs **P11 + P5** | **P1 + P4** vs **P2 + P3** |
| R9 | **P9 + P12** vs **P10 + P8** | **P11 + P7** vs **P1 + P6** | **P2 + P5** vs **P3 + P4** |
| R10 | **P10 + P12** vs **P11 + P9** | **P1 + P8** vs **P2 + P7** | **P3 + P6** vs **P4 + P5** |
| R11 | **P11 + P12** vs **P1 + P10** | **P2 + P9** vs **P3 + P8** | **P4 + P7** vs **P5 + P6** |

👉 [**Open interactive 12-player Padel Americano sheet with QR court scoring**](https://courtbracket.com/padel-americano/12-player?utm_source=github&utm_medium=readme)

### 16 Players · 4 Courts · 7 Rounds (2-Hour Club Social)

| Round | Court 1 | Court 2 | Court 3 | Court 4 |
| :---: | :---: | :---: | :---: | :---: |
| R1 | **P1 + P2** vs **P3 + P4** | **P5 + P6** vs **P7 + P8** | **P9 + P10** vs **P11 + P12** | **P13 + P14** vs **P15 + P16** |
| R2 | **P7 + P1** vs **P8 + P2** | **P13 + P15** vs **P5 + P4** | **P11 + P10** vs **P16 + P14** | **P6 + P3** vs **P9 + P12** |
| R3 | **P10 + P5** vs **P3 + P2** | **P7 + P16** vs **P1 + P9** | **P6 + P14** vs **P4 + P13** | **P15 + P12** vs **P8 + P11** |
| R4 | **P7 + P5** vs **P11 + P16** | **P13 + P6** vs **P10 + P3** | **P9 + P8** vs **P4 + P2** | **P12 + P1** vs **P15 + P14** |
| R5 | **P4 + P16** vs **P3 + P12** | **P8 + P1** vs **P5 + P13** | **P6 + P2** vs **P15 + P11** | **P9 + P7** vs **P14 + P10** |
| R6 | **P6 + P8** vs **P16 + P3** | **P4 + P15** vs **P10 + P7** | **P12 + P14** vs **P2 + P5** | **P11 + P9** vs **P1 + P13** |
| R7 | **P9 + P3** vs **P15 + P8** | **P4 + P10** vs **P11 + P5** | **P13 + P16** vs **P2 + P7** | **P1 + P14** vs **P6 + P12** |

👉 [**Open interactive 16-player Padel Americano sheet with Live TV leaderboard**](https://courtbracket.com/padel-americano/16-player?utm_source=github&utm_medium=readme)
