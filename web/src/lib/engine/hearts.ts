/** Hearts views and actions as the engine serializes them (crates/games/hearts). */
import type { Place } from './index.js';

export type { Place };

export type Suit = 'clubs' | 'diamonds' | 'spades' | 'hearts';

export interface Face {
	id: number;
	suit: Suit;
	/** 2..14 (J=11, Q=12, K=13, A=14). */
	rank: number;
}

export type PassDirection = 'left' | 'right' | 'across' | 'hold';

export interface HandResult {
	points: [number, number, number, number];
	moon: number | null;
	revoke: number | null;
	/** Who took the queen of spades (null after a revoke). */
	queen?: number | null;
}

export interface PublicView {
	phase: 'dealing' | 'passing' | 'receiving' | 'firstLead' | 'playing' | 'exposing' | 'finished';
	declined: boolean[];
	handNumber: number;
	passDirection: PassDirection;
	handSizes: number[];
	passed: boolean[];
	turn: number | null;
	trick: { seat: number; face: Face | null }[];
	tricksDone: number;
	heartsBroken: boolean;
	handPoints: number[];
	scores: number[];
	lastTrick: { leader: number; cards: number[]; winner: number } | null;
	history: HandResult[];
	outcome: Place[] | null;
}

export interface HandCard {
	card: number;
	face: Face | null;
}

export interface PrivateView {
	seat: number;
	hand: HandCard[];
	passing: [number, number, number] | null;
}

export type Action =
	| { type: 'pass'; cards: [number, number, number] }
	| { type: 'play'; card: number }
	| { type: 'noTwoOfClubs' };

const SUITS: Suit[] = ['clubs', 'diamonds', 'spades', 'hearts'];

/** CardId → face, the same numbering as the engine (`suit * 13 + rank - 2`). */
export function faceOf(id: number): Face {
	return { id, suit: SUITS[Math.floor(id / 13) % 4], rank: (id % 13) + 2 };
}

export function rankLabel(rank: number): string {
	return ({ 11: 'J', 12: 'Q', 13: 'K', 14: 'A' } as Record<number, string>)[rank] ?? String(rank);
}

const SUIT_NAMES: Record<Suit, string> = {
	clubs: 'clubs',
	diamonds: 'diamonds',
	spades: 'spades',
	hearts: 'hearts'
};

const RANK_NAMES: Record<number, string> = { 11: 'jack', 12: 'queen', 13: 'king', 14: 'ace' };

export function cardName(f: Face): string {
	return `${RANK_NAMES[f.rank] ?? f.rank} of ${SUIT_NAMES[f.suit]}`;
}

/** Moves a Hearts client makes by itself: a lone "I don't hold the 2♣". */
export function heartsAutoMoves(snap: { legal: unknown[] }): Action | null {
	const [only] = snap.legal as Action[];
	return snap.legal.length === 1 && only?.type === 'noTwoOfClubs' ? only : null;
}
