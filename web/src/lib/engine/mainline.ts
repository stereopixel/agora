/** Mainline views and actions as the engine serializes them (crates/games/mainline). */
import type { Place } from './index.js';

export type { Place };

export type Colour = 'purple' | 'blue' | 'orange' | 'white' | 'green' | 'yellow' | 'black' | 'red';
/** A train card: its colour, or null for a locomotive. */
export type Card = Colour | null;

export type PhaseName =
	| 'shuffling'
	| 'mixing'
	| 'dealing'
	| 'firstTickets'
	| 'turn'
	| 'tunnel'
	| 'tickets'
	| 'scoring'
	| 'over';

export interface PlayerView {
	trains: number;
	/** The cities of the stations built. */
	stations: number[];
	/** Route points so far (tickets are secret until the end). */
	points: number;
	/** Spaces in the longest line, and its routes. */
	longest: number;
	line: number[];
	hand: number;
	tickets: number;
	offered: number;
}

export interface DigView {
	route: number;
	/** The colour played; null: only locomotives. */
	colour: Colour | null;
	laid: Card[];
	turned: Card[];
	extra: number;
}

export interface TicketScore {
	/** Joined, those over a borrowed route too. */
	done: number[];
	/** The route each station borrows (L9.3): the station's city, and another player's route. */
	borrowed: [city: number, route: number][];
	missed: number[];
	total: number;
}

export interface Final {
	routes: number;
	tickets: TicketScore;
	stations: number;
	express: number;
	total: number;
}

export type Event =
	| { type: 'tookRow'; seat: number; slot: number; card: Card }
	| { type: 'tookDeck'; seat: number }
	| { type: 'rowCleared'; cards: Card[] }
	| { type: 'claimed'; seat: number; route: number; cards: Card[]; points: number }
	| { type: 'dug'; seat: number; route: number; cards: Card[]; turned: Card[]; extra: number }
	| { type: 'leftTunnel'; seat: number; route: number }
	| { type: 'built'; seat: number; city: number; cards: Card[] }
	| { type: 'drewTickets'; seat: number; count: number }
	| { type: 'keptTickets'; seat: number; count: number }
	| { type: 'passed'; seat: number }
	| { type: 'lastRound'; seat: number };

export interface PublicView {
	phase: PhaseName;
	start: number;
	current: number | null;
	/** The current seat has taken its first card. */
	drawn: boolean;
	chosen: number[];
	/** The five face-up cards; null is an empty place. */
	row: ({ colour: Card } | null)[];
	deck: number;
	discard: number;
	tickets: number;
	/** By route. */
	owners: (number | null)[];
	closed: number[];
	players: PlayerView[];
	dig: DigView | null;
	/** Turns left in the last round. */
	last: number | null;
	events: Event[];
	eventCount: number;
	/** Route points of every seat after each turn. */
	history: number[][];
	finals: Final[];
	outcome: Place[] | null;
}

export interface HandCard {
	card: number;
	colour: Card;
}

export interface TicketView {
	card: number;
	ticket: number;
	done: boolean;
	borrowed: boolean;
}

export interface PrivateView {
	seat: number;
	hand: HandCard[];
	tickets: TicketView[];
	offered: TicketView[];
}

export type Action =
	| { type: 'keepTickets'; cards: number[] }
	| { type: 'takeRow'; slot: number }
	| { type: 'takeDeck' }
	| { type: 'claim'; route: number; cards: number[] }
	| { type: 'payTunnel'; cards: number[] }
	| { type: 'leaveTunnel' }
	| { type: 'drawTickets' }
	| { type: 'build'; city: number; cards: number[] }
	| { type: 'pass' };

export const COLOURS: Colour[] = [
	'purple',
	'blue',
	'orange',
	'white',
	'green',
	'yellow',
	'black',
	'red'
];

/** Mainline has no moves a client makes by itself. */
export function mainlineAutoMoves(): null {
	return null;
}
