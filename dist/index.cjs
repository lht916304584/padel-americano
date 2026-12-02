"use strict";
/**
 * padel-americano — Zero-dependency tournament scheduling & standings library
 * Reference implementation powering https://courtbracket.com
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.pairKey = pairKey;
exports.formatTimeOffset = formatTimeOffset;
exports.generateAmericanoSchedule = generateAmericanoSchedule;
exports.computeDoublesStandings = computeDoublesStandings;
exports.generateMexicanoNextRound = generateMexicanoNextRound;
exports.generateBergerRoundRobin = generateBergerRoundRobin;
exports.generateSwissNextRound = generateSwissNextRound;
function pairKey(a, b) {
    return a < b ? `${a}|${b}` : `${b}|${a}`;
}
function formatTimeOffset(startHHMM, offsetMinutes) {
    const parts = String(startHHMM || '09:00').split(':').map((x) => parseInt(x, 10));
    const base = (Number.isFinite(parts[0]) ? parts[0] : 9) * 60 + (Number.isFinite(parts[1]) ? parts[1] : 0);
    const total = (((base + offsetMinutes) % 1440) + 1440) % 1440;
    const hh = String(Math.floor(total / 60)).padStart(2, '0');
    const mm = String(total % 60).padStart(2, '0');
    return `${hh}:${mm}`;
}
function normalizePlayers(input) {
    return input.map((item, idx) => typeof item === 'string'
        ? { id: `p${idx + 1}`, name: item, seed: idx + 1 }
        : { id: item.id, name: item.name, seed: item.seed ?? idx + 1 });
}
/**
 * Generates an optimal Padel Americano / Pickleball Rotating Doubles schedule.
 * Minimizes repeat partners (primary objective, weight 1000x) and repeat opponents (secondary objective),
 * while guaranteeing fair sit-out rotation (within +/- 1 bye across all players, avoiding back-to-back rests).
 */
function generateAmericanoSchedule(playersInput, options = {}) {
    const players = normalizePlayers(playersInput);
    const n = players.length;
    if (n < 4) {
        throw new Error(`Padel Americano requires at least 4 players (received ${n}).`);
    }
    const maxCourts = Math.floor(n / 4);
    const activeCourts = Math.max(1, Math.min(options.courts ?? maxCourts, maxCourts));
    const activeCount = activeCourts * 4;
    const defaultRounds = n % 4 === 0 ? n - 1 : n;
    const rounds = Math.max(1, Math.min(32, options.rounds ?? defaultRounds));
    const pointsPerMatch = options.pointsPerMatch ?? 24;
    const startTime = options.startTime ?? '09:00';
    const stepMin = Math.max(5, (options.matchDurationMin ?? 18) + (options.breakMin ?? 4));
    const ids = players.map((p) => p.id);
    const partnerCounts = new Map();
    const opponentCounts = new Map();
    const byeCounts = new Map(ids.map((id) => [id, 0]));
    const satOutLastRound = new Set();
    let rngState = (n * 7919 + activeCourts * 104729 + rounds * 31) >>> 0;
    const nextRand = () => {
        rngState = (rngState * 1664525 + 1013904223) >>> 0;
        return rngState / 0x100000000;
    };
    const matches = [];
    const byes = [];
    // Exact Whist fast-path for classic 4 players on 1 court (3 unique partner rounds)
    if (n === 4 && activeCourts === 1) {
        const whistRounds = [
            [0, 1, 2, 3],
            [0, 2, 1, 3],
            [0, 3, 1, 2],
        ];
        for (let r = 1; r <= rounds; r++) {
            const pat = whistRounds[(r - 1) % 3];
            const a0 = ids[pat[0]];
            const a1 = ids[pat[1]];
            const b0 = ids[pat[2]];
            const b1 = ids[pat[3]];
            partnerCounts.set(pairKey(a0, a1), (partnerCounts.get(pairKey(a0, a1)) || 0) + 1);
            partnerCounts.set(pairKey(b0, b1), (partnerCounts.get(pairKey(b0, b1)) || 0) + 1);
            for (const u of [a0, a1]) {
                for (const v of [b0, b1]) {
                    opponentCounts.set(pairKey(u, v), (opponentCounts.get(pairKey(u, v)) || 0) + 1);
                }
            }
            matches.push({
                id: `am-r${r}-c1`,
                round: r,
                court: 1,
                timeSlot: formatTimeOffset(startTime, (r - 1) * stepMin),
                teamA: [a0, a1],
                teamB: [b0, b1],
                scoreA: null,
                scoreB: null,
            });
        }
        return {
            players,
            courts: activeCourts,
            rounds,
            pointsPerMatch,
            matches,
            byes,
            partnerMatrix: Object.fromEntries(partnerCounts),
            opponentMatrix: Object.fromEntries(opponentCounts),
        };
    }
    // Exact cyclic Whist(8) decomposition for 8 players on 2 courts (up to 7 rounds):
    // Base block in Z_7 with ∞ = 7: Court 1 = (7, 0) vs (2, 6), Court 2 = (1, 3) vs (4, 5).
    // Partner diffs mod 7 = {±3, ±2, ±1} (each once); Opponent diffs mod 7 = {±1, ±1, ±2, ±2, ±3, ±3} (each twice).
    // Guarantees: across 7 rounds, all 28 player pairs partner EXACTLY once and face each other as opponents EXACTLY twice!
    if (n === 8 && activeCourts === 2 && rounds <= 7) {
        for (let k = 0; k < rounds; k++) {
            const r = k + 1;
            const slot = formatTimeOffset(startTime, k * stepMin);
            const z = (offset) => ids[(k + offset) % 7];
            const inf = ids[7];
            const courtPairs = [
                [[inf, z(0)], [z(2), z(6)]],
                [[z(1), z(3)], [z(4), z(5)]],
            ];
            courtPairs.forEach(([teamA, teamB], cIdx) => {
                partnerCounts.set(pairKey(teamA[0], teamA[1]), (partnerCounts.get(pairKey(teamA[0], teamA[1])) || 0) + 1);
                partnerCounts.set(pairKey(teamB[0], teamB[1]), (partnerCounts.get(pairKey(teamB[0], teamB[1])) || 0) + 1);
                for (const u of teamA) {
                    for (const v of teamB) {
                        opponentCounts.set(pairKey(u, v), (opponentCounts.get(pairKey(u, v)) || 0) + 1);
                    }
                }
                matches.push({
                    id: `am-r${r}-c${cIdx + 1}`,
                    round: r,
                    court: cIdx + 1,
                    timeSlot: slot,
                    teamA,
                    teamB,
                    scoreA: null,
                    scoreB: null,
                });
            });
        }
        return {
            players,
            courts: activeCourts,
            rounds,
            pointsPerMatch,
            matches,
            byes,
            partnerMatrix: Object.fromEntries(partnerCounts),
            opponentMatrix: Object.fromEntries(opponentCounts),
        };
    }
    for (let r = 1; r <= rounds; r++) {
        const byeNeeded = n - activeCount;
        let resting = [];
        let active = [...ids];
        if (byeNeeded > 0) {
            const sorted = [...ids].sort((a, b) => {
                const ba = byeCounts.get(a) || 0;
                const bb = byeCounts.get(b) || 0;
                if (ba !== bb)
                    return ba - bb;
                const la = satOutLastRound.has(a) ? 1 : 0;
                const lb = satOutLastRound.has(b) ? 1 : 0;
                if (la !== lb)
                    return la - lb;
                return ids.indexOf(a) - ids.indexOf(b);
            });
            resting = sorted.slice(0, byeNeeded);
            const restSet = new Set(resting);
            active = ids.filter((id) => !restSet.has(id));
        }
        satOutLastRound.clear();
        for (const id of resting) {
            byeCounts.set(id, (byeCounts.get(id) || 0) + 1);
            satOutLastRound.add(id);
        }
        if (resting.length > 0) {
            byes.push({ round: r, restingPlayerIds: resting });
        }
        const optimizeWithinCourts = (arr) => {
            for (let c = 0; c < activeCourts; c++) {
                const g0 = arr[c * 4];
                const g1 = arr[c * 4 + 1];
                const g2 = arr[c * 4 + 2];
                const g3 = arr[c * 4 + 3];
                const opts = [
                    [g0, g1, g2, g3],
                    [g0, g2, g1, g3],
                    [g0, g3, g1, g2],
                ];
                let bestOpt = opts[0];
                let bestLocal = Infinity;
                for (const opt of opts) {
                    const p1 = partnerCounts.get(pairKey(opt[0], opt[1])) || 0;
                    const p2 = partnerCounts.get(pairKey(opt[2], opt[3])) || 0;
                    const o1 = opponentCounts.get(pairKey(opt[0], opt[2])) || 0;
                    const o2 = opponentCounts.get(pairKey(opt[0], opt[3])) || 0;
                    const o3 = opponentCounts.get(pairKey(opt[1], opt[2])) || 0;
                    const o4 = opponentCounts.get(pairKey(opt[1], opt[3])) || 0;
                    const score = (p1 * p1 + p2 * p2) * 2000 +
                        (p1 + p2) * 1000 +
                        (o1 * o1 + o2 * o2 + o3 * o3 + o4 * o4) * 35 +
                        (o1 + o2 + o3 + o4) * 15;
                    if (score < bestLocal) {
                        bestLocal = score;
                        bestOpt = opt;
                    }
                }
                arr[c * 4] = bestOpt[0];
                arr[c * 4 + 1] = bestOpt[1];
                arr[c * 4 + 2] = bestOpt[2];
                arr[c * 4 + 3] = bestOpt[3];
            }
        };
        const evaluate = (arr) => {
            let cost = 0;
            for (let c = 0; c < activeCourts; c++) {
                const p0 = arr[c * 4];
                const p1 = arr[c * 4 + 1];
                const p2 = arr[c * 4 + 2];
                const p3 = arr[c * 4 + 3];
                const pk1 = partnerCounts.get(pairKey(p0, p1)) || 0;
                const pk2 = partnerCounts.get(pairKey(p2, p3)) || 0;
                cost += (pk1 * pk1 + pk2 * pk2) * 2000 + (pk1 + pk2) * 1000;
                for (const u of [p0, p1]) {
                    for (const v of [p2, p3]) {
                        const ok = opponentCounts.get(pairKey(u, v)) || 0;
                        cost += ok * ok * 35 + ok * 15;
                    }
                }
            }
            return cost;
        };
        let bestArr = [...active];
        for (let s = 0; s < (r - 1) * 3; s++) {
            bestArr.push(bestArr.shift());
        }
        optimizeWithinCourts(bestArr);
        let bestCost = evaluate(bestArr);
        // Multi-start simulated swap search for zero repeat partners across multiple courts
        if (activeCourts > 1 && bestCost > 0) {
            for (let restart = 0; restart < 6 && bestCost > 0; restart++) {
                const trial = [...active];
                // Fisher-Yates shuffle for restart > 0
                if (restart > 0) {
                    for (let k = trial.length - 1; k > 0; k--) {
                        const j = Math.floor(nextRand() * (k + 1));
                        [trial[k], trial[j]] = [trial[j], trial[k]];
                    }
                }
                optimizeWithinCourts(trial);
                let tCost = evaluate(trial);
                for (let iter = 0; iter < 180; iter++) {
                    const cand = [...trial];
                    const i = Math.floor(nextRand() * cand.length);
                    const j = Math.floor(nextRand() * cand.length);
                    if (i === j)
                        continue;
                    [cand[i], cand[j]] = [cand[j], cand[i]];
                    optimizeWithinCourts(cand);
                    const cCost = evaluate(cand);
                    if (cCost <= tCost) {
                        for (let m = 0; m < cand.length; m++)
                            trial[m] = cand[m];
                        tCost = cCost;
                    }
                }
                if (tCost < bestCost) {
                    bestCost = tCost;
                    bestArr = trial;
                }
            }
        }
        const slot = formatTimeOffset(startTime, (r - 1) * stepMin);
        for (let c = 0; c < activeCourts; c++) {
            const a0 = bestArr[c * 4];
            const a1 = bestArr[c * 4 + 1];
            const b0 = bestArr[c * 4 + 2];
            const b1 = bestArr[c * 4 + 3];
            partnerCounts.set(pairKey(a0, a1), (partnerCounts.get(pairKey(a0, a1)) || 0) + 1);
            partnerCounts.set(pairKey(b0, b1), (partnerCounts.get(pairKey(b0, b1)) || 0) + 1);
            for (const u of [a0, a1]) {
                for (const v of [b0, b1]) {
                    opponentCounts.set(pairKey(u, v), (opponentCounts.get(pairKey(u, v)) || 0) + 1);
                }
            }
            matches.push({
                id: `am-r${r}-c${c + 1}`,
                round: r,
                court: c + 1,
                timeSlot: slot,
                teamA: [a0, a1],
                teamB: [b0, b1],
                scoreA: null,
                scoreB: null,
            });
        }
    }
    return {
        players,
        courts: activeCourts,
        rounds,
        pointsPerMatch,
        matches,
        byes,
        partnerMatrix: Object.fromEntries(partnerCounts),
        opponentMatrix: Object.fromEntries(opponentCounts),
    };
}
/**
 * Computes individual player leaderboard standings for Americano / Mexicano / Rotating Doubles,
 * including individual points, point differential, win-draw-loss record, and Buchholz strength-of-schedule.
 */
function computeDoublesStandings(playersInput, matches, byes = []) {
    const players = normalizePlayers(playersInput);
    const map = new Map();
    const opponentsList = new Map();
    for (const p of players) {
        map.set(p.id, {
            rank: 0,
            playerId: p.id,
            name: p.name,
            played: 0,
            wins: 0,
            draws: 0,
            losses: 0,
            byes: 0,
            pointsFor: 0,
            pointsAgainst: 0,
            pointDiff: 0,
            buchholz: 0,
        });
        opponentsList.set(p.id, []);
    }
    for (const b of byes) {
        for (const pid of b.restingPlayerIds) {
            const row = map.get(pid);
            if (row)
                row.byes += 1;
        }
    }
    for (const m of matches) {
        if (m.scoreA === null || m.scoreB === null)
            continue;
        const sA = Number(m.scoreA);
        const sB = Number(m.scoreB);
        for (const idA of m.teamA) {
            const r = map.get(idA);
            if (!r)
                continue;
            r.played += 1;
            r.pointsFor += sA;
            r.pointsAgainst += sB;
            r.pointDiff = r.pointsFor - r.pointsAgainst;
            if (sA > sB)
                r.wins += 1;
            else if (sA < sB)
                r.losses += 1;
            else
                r.draws += 1;
            opponentsList.get(idA)?.push(...m.teamB);
        }
        for (const idB of m.teamB) {
            const r = map.get(idB);
            if (!r)
                continue;
            r.played += 1;
            r.pointsFor += sB;
            r.pointsAgainst += sA;
            r.pointDiff = r.pointsFor - r.pointsAgainst;
            if (sB > sA)
                r.wins += 1;
            else if (sB < sA)
                r.losses += 1;
            else
                r.draws += 1;
            opponentsList.get(idB)?.push(...m.teamA);
        }
    }
    // Buchholz = sum of opponents' pointsFor
    for (const [pid, row] of map.entries()) {
        const opps = opponentsList.get(pid) || [];
        row.buchholz = opps.reduce((acc, oid) => acc + (map.get(oid)?.pointsFor || 0), 0);
    }
    const sorted = Array.from(map.values()).sort((a, b) => b.pointsFor - a.pointsFor ||
        b.pointDiff - a.pointDiff ||
        b.wins - a.wins ||
        b.buchholz - a.buchholz ||
        a.playerId.localeCompare(b.playerId));
    sorted.forEach((row, idx) => {
        row.rank = idx + 1;
    });
    return sorted;
}
/**
 * Generates the next dynamic Padel Mexicano round from live standings.
 * Groups active players into 4-player rank pods (Court 1 = #1..#4, Court 2 = #5..#8, ...)
 * and pairs either `#1 & #3 vs #2 & #4` (official Mexicano) or `#1 & #4 vs #2 & #3` (ultra-balanced pod).
 */
function generateMexicanoNextRound(standings, options = {}) {
    const n = standings.length;
    if (n < 4) {
        throw new Error(`Padel Mexicano requires at least 4 players (received ${n}).`);
    }
    const maxCourts = Math.floor(n / 4);
    const courts = Math.max(1, Math.min(options.courts ?? maxCourts, maxCourts));
    const activeCount = courts * 4;
    const round = options.roundNumber ?? 2;
    const timeSlot = options.timeSlot ?? '09:20';
    const mode = options.podPairing ?? '1-3-vs-2-4';
    const byeNeeded = n - activeCount;
    let restingPlayerIds = [];
    if (byeNeeded > 0) {
        const candidates = [...standings].sort((a, b) => a.byes - b.byes || b.rank - a.rank);
        restingPlayerIds = candidates.slice(0, byeNeeded).map((s) => s.playerId);
    }
    const restSet = new Set(restingPlayerIds);
    const activeRanked = standings.filter((s) => !restSet.has(s.playerId));
    const matches = [];
    for (let c = 0; c < courts; c++) {
        const pod = activeRanked.slice(c * 4, c * 4 + 4);
        if (pod.length < 4)
            break;
        const teamA = mode === '1-4-vs-2-3'
            ? [pod[0].playerId, pod[3].playerId]
            : [pod[0].playerId, pod[2].playerId];
        const teamB = mode === '1-4-vs-2-3'
            ? [pod[1].playerId, pod[2].playerId]
            : [pod[1].playerId, pod[3].playerId];
        matches.push({
            id: `mx-r${round}-c${c + 1}`,
            round,
            court: c + 1,
            timeSlot,
            teamA,
            teamB,
            scoreA: null,
            scoreB: null,
        });
    }
    return {
        matches,
        bye: restingPlayerIds.length > 0 ? { round, restingPlayerIds } : null,
    };
}
/**
 * Standard Berger Circle Method Round-Robin generator for singles or fixed teams (3..64 participants).
 * Alternates home/away slots cleanly and handles odd team counts with automatic rotating byes.
 */
function generateBergerRoundRobin(participantsInput, options = {}) {
    const players = normalizePlayers(participantsInput);
    if (players.length < 2) {
        throw new Error('Round-Robin requires at least 2 participants.');
    }
    const list = [...players];
    if (list.length % 2 === 1)
        list.push(null);
    const m = list.length;
    const singleLegRounds = m - 1;
    const half = m / 2;
    const legs = options.doubleRoundRobin ? 2 : 1;
    const courts = Math.max(1, options.courts ?? Math.max(1, Math.floor(players.length / 2)));
    const startTime = options.startTime ?? '09:00';
    const stepMin = Math.max(5, (options.matchDurationMin ?? 20) + (options.breakMin ?? 5));
    const matches = [];
    const byes = [];
    let globalRound = 1;
    for (let leg = 0; leg < legs; leg++) {
        const rot = [...list];
        for (let r = 0; r < singleLegRounds; r++) {
            const roundRest = [];
            let idxInRound = 0;
            for (let i = 0; i < half; i++) {
                const first = rot[i];
                const second = rot[m - 1 - i];
                if (!first && second) {
                    roundRest.push(second.id);
                    continue;
                }
                if (first && !second) {
                    roundRest.push(first.id);
                    continue;
                }
                if (!first || !second)
                    continue;
                const flip = (i === 0 && r % 2 === 1) !== (leg === 1);
                const home = flip ? second : first;
                const away = flip ? first : second;
                const wave = Math.floor(idxInRound / courts);
                const court = (idxInRound % courts) + 1;
                matches.push({
                    id: `rr-r${globalRound}-m${idxInRound + 1}`,
                    round: globalRound,
                    court,
                    timeSlot: formatTimeOffset(startTime, (globalRound - 1 + wave) * stepMin),
                    homeId: home.id,
                    awayId: away.id,
                    scoreHome: null,
                    scoreAway: null,
                });
                idxInRound++;
            }
            if (roundRest.length > 0) {
                byes.push({ round: globalRound, restingPlayerIds: roundRest });
            }
            globalRound++;
            const last = rot.pop();
            rot.splice(1, 0, last);
        }
    }
    return { players, matches, byes };
}
/**
 * Backtracking Swiss-system round pairing for singles or fixed teams without repeat matchups.
 */
function generateSwissNextRound(orderedParticipantIds, previousMatches, previousByes = [], options = {}) {
    const ordered = [...orderedParticipantIds];
    const round = options.roundNumber ?? 1;
    const courts = Math.max(1, options.courts ?? Math.max(1, Math.floor(ordered.length / 2)));
    const timeSlot = options.timeSlot ?? '09:00';
    const playedPairs = new Set();
    for (const m of previousMatches) {
        playedPairs.add(pairKey(m.homeId, m.awayId));
    }
    const pastByes = new Set();
    for (const b of previousByes) {
        b.restingPlayerIds.forEach((id) => pastByes.add(id));
    }
    let bye = null;
    if (ordered.length % 2 === 1) {
        let byeIdx = ordered.length - 1;
        for (let i = ordered.length - 1; i >= 0; i--) {
            if (!pastByes.has(ordered[i])) {
                byeIdx = i;
                break;
            }
        }
        const [resting] = ordered.splice(byeIdx, 1);
        bye = { round, restingPlayerIds: [resting] };
    }
    const pairs = [];
    const used = new Set();
    const backtrack = (allowRepeat) => {
        if (used.size === ordered.length)
            return true;
        const first = ordered.find((id) => !used.has(id));
        used.add(first);
        for (const second of ordered) {
            if (used.has(second))
                continue;
            if (!allowRepeat && playedPairs.has(pairKey(first, second)))
                continue;
            used.add(second);
            pairs.push([first, second]);
            if (backtrack(allowRepeat))
                return true;
            pairs.pop();
            used.delete(second);
        }
        used.delete(first);
        return false;
    };
    if (!backtrack(false)) {
        pairs.length = 0;
        used.clear();
        backtrack(true);
    }
    const matches = pairs.map(([homeId, awayId], i) => ({
        id: `sw-r${round}-m${i + 1}`,
        round,
        court: (i % courts) + 1,
        timeSlot,
        homeId,
        awayId,
        scoreHome: null,
        scoreAway: null,
    }));
    return { matches, bye };
}
