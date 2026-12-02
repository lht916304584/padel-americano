/**
 * padel-americano — Zero-dependency tournament scheduling & standings library
 * Reference implementation powering https://courtbracket.com
 */
export interface Player {
    id: string;
    name: string;
    seed?: number;
}
export interface DoublesMatch {
    id: string;
    round: number;
    court: number;
    timeSlot: string;
    teamA: [string, string];
    teamB: [string, string];
    scoreA: number | null;
    scoreB: number | null;
}
export interface SinglesOrTeamMatch {
    id: string;
    round: number;
    court: number;
    timeSlot: string;
    homeId: string;
    awayId: string;
    scoreHome: number | null;
    scoreAway: number | null;
}
export interface RoundByes {
    round: number;
    restingPlayerIds: string[];
}
export interface AmericanoOptions {
    /** Number of courts available simultaneously (default: floor(players / 4)) */
    courts?: number;
    /** Number of rounds to schedule (default: players - 1 for multiples of 4, else players) */
    rounds?: number;
    /** Total fixed points per match, e.g. 16, 21, 24, or 32 (default: 24) */
    pointsPerMatch?: number;
    /** Start clock in HH:MM 24-hour format (default: "09:00") */
    startTime?: string;
    /** Match duration in minutes (default: 18) */
    matchDurationMin?: number;
    /** Changeover break in minutes between rounds (default: 4) */
    breakMin?: number;
}
export interface AmericanoSchedule {
    players: Player[];
    courts: number;
    rounds: number;
    pointsPerMatch: number;
    matches: DoublesMatch[];
    byes: RoundByes[];
    partnerMatrix: Record<string, number>;
    opponentMatrix: Record<string, number>;
}
export interface MexicanoPodOptions {
    /** Pairing mode inside each 4-player rank pod: "1-3-vs-2-4" (official Mexicano) or "1-4-vs-2-3" (balanced court) */
    podPairing?: '1-3-vs-2-4' | '1-4-vs-2-3';
    courts?: number;
    roundNumber?: number;
    timeSlot?: string;
    previousByes?: RoundByes[];
    previousMatches?: DoublesMatch[];
}
export interface StandingEntry {
    rank: number;
    playerId: string;
    name: string;
    played: number;
    wins: number;
    draws: number;
    losses: number;
    byes: number;
    pointsFor: number;
    pointsAgainst: number;
    pointDiff: number;
    buchholz: number;
}
export declare function pairKey(a: string, b: string): string;
export declare function formatTimeOffset(startHHMM: string, offsetMinutes: number): string;
/**
 * Generates an optimal Padel Americano / Pickleball Rotating Doubles schedule.
 * Minimizes repeat partners (primary objective, weight 1000x) and repeat opponents (secondary objective),
 * while guaranteeing fair sit-out rotation (within +/- 1 bye across all players, avoiding back-to-back rests).
 */
export declare function generateAmericanoSchedule(playersInput: (string | Player)[], options?: AmericanoOptions): AmericanoSchedule;
/**
 * Computes individual player leaderboard standings for Americano / Mexicano / Rotating Doubles,
 * including individual points, point differential, win-draw-loss record, and Buchholz strength-of-schedule.
 */
export declare function computeDoublesStandings(playersInput: (string | Player)[], matches: DoublesMatch[], byes?: RoundByes[]): StandingEntry[];
/**
 * Generates the next dynamic Padel Mexicano round from live standings.
 * Groups active players into 4-player rank pods (Court 1 = #1..#4, Court 2 = #5..#8, ...)
 * and pairs either `#1 & #3 vs #2 & #4` (official Mexicano) or `#1 & #4 vs #2 & #3` (ultra-balanced pod).
 */
export declare function generateMexicanoNextRound(standings: StandingEntry[], options?: MexicanoPodOptions): {
    matches: DoublesMatch[];
    bye: RoundByes | null;
};
/**
 * Standard Berger Circle Method Round-Robin generator for singles or fixed teams (3..64 participants).
 * Alternates home/away slots cleanly and handles odd team counts with automatic rotating byes.
 */
export declare function generateBergerRoundRobin(participantsInput: (string | Player)[], options?: {
    doubleRoundRobin?: boolean;
    courts?: number;
    startTime?: string;
    matchDurationMin?: number;
    breakMin?: number;
}): {
    players: Player[];
    matches: SinglesOrTeamMatch[];
    byes: RoundByes[];
};
/**
 * Backtracking Swiss-system round pairing for singles or fixed teams without repeat matchups.
 */
export declare function generateSwissNextRound(orderedParticipantIds: string[], previousMatches: {
    homeId: string;
    awayId: string;
}[], previousByes?: RoundByes[], options?: {
    roundNumber?: number;
    courts?: number;
    timeSlot?: string;
}): {
    matches: SinglesOrTeamMatch[];
    bye: RoundByes | null;
};
