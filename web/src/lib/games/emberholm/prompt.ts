/**
 * What Emberholm's prompt bar says: the status line (your move or whose), the hint under it, and
 * the turn's steps. Pure: the table gathers what they read into a {@link PromptCtx}.
 */
import { HELD_LIMIT } from '#lib/engine/ashfleet.js';
import type { PublicView } from '#lib/engine/emberholm.js';
import type { TrackPhase } from '#lib/design/table/PhaseTrack.svelte';
import { turn, wait, work, type Status } from '../watch.svelte.js';
import type { Mode } from './moves.svelte.js';

export interface PromptCtx {
	pub: PublicView;
	me: number;
	myTurn: boolean;
	busy: boolean;
	isAsh: boolean;
	isTide: boolean;
	/** R3.3: a second turn (large island). */
	second: boolean;
	/** The label of a staged move, if one waits for its confirming tap. */
	pending: string | null;
	/** An expansion's pick in progress: what it asks. */
	picking: string | null;
	opening: boolean;
	openingCorner: number | null;
	routeChoice: boolean;
	seaRoute: boolean;
	mode: Mode | null;
	/** Your guard picked on the board: what it is, and whether it stands active. */
	guard: { name: string; active: boolean; /** Nothing it can do now. */ idle: boolean } | null;
	/** A trade is being put together in the panel. */
	composing: boolean;
	/** What you can pay for in Build now, as its rows are named ("Road"). */
	buildable: string[];
	canClaim: boolean;
	owe: number;
	handLimit: number;
	robberPicking: boolean;
	veinOwed: number;
	/** Offers waiting on you, and whether one names you. */
	toMe: number;
	toMeByName: boolean;
	pickLine: string | null;
	heldProgress: number;
	/** The seats the table waits on, as "Ada and Basil". */
	others: string;
	name: (s: number) => string;
	/** Ashfleet's status while the fleet or a card asks something. */
	ashStatus: () => Status;
}

/** A2.4: Ashfleet's second placement is a city. */
export const placesCity = (pub: PublicView) =>
	!!pub.ashfleet && pub.phase === 'opening' && (pub.openingStep ?? 0) >= pub.seats;
const placing = (pub: PublicView) => (placesCity(pub) ? 'city' : 'settlement');

const phaseOf = (c: PromptCtx) => c.pub.phase;

/** "You can afford: road or city"; past three, how many. */
export function canBuildLine(names: readonly string[]): string {
	if (!names.length) return 'Nothing you can afford yet';
	if (names.length > 3) return `${names.length} things you can afford`;
	const low = names.map((n) => n.toLowerCase());
	return `You can afford: ${low.length > 1 ? `${low.slice(0, -1).join(', ')} or ${low.at(-1)}` : low[0]}`;
}

export function hintOf(c: PromptCtx): string {
	if (c.busy) return '';
	if (c.pending && c.myTurn) return 'Tap it again, or pick another spot.';
	if (c.picking && c.myTurn) return 'Tap a marked spot on the island.';
	if (c.guard?.idle) return 'Nothing it can do right now: tap an action to see why.';
	if (c.guard)
		return c.guard.active
			? 'Active: it can move, or chase the robber.'
			: 'Idle: activate it so it counts when the fleet lands.';
	if (c.composing) return 'Tap the cards on each side, then send it from the panel.';
	switch (phaseOf(c)) {
		case 'opening':
			if (!c.opening)
				return c.isAsh
					? 'Each player places a settlement and a road, then a city and a road in reverse order.'
					: 'Each player places a settlement and a road, then a second pair in reverse order.';
			return c.openingCorner === null
				? placesCity(c.pub)
					? 'Tap a marked corner. The hexes around it pay you a card each now.'
					: 'Tap a marked corner. Settlements need at least two sides between them.'
				: `Tap a marked side next to your ${placing(c.pub)}.${c.routeChoice ? ' Switch to a ship with the button.' : ''}`;
		case 'roll':
			if (c.myTurn)
				return c.canClaim
					? 'Your relics make enough points: show them to win now.'
					: 'Every hex showing the number pays the settlements and cities around it.';
			return 'When they roll, every hex with that number pays its neighbours, you included.';
		case 'discard':
			return c.owe
				? `A 7, and you hold over ${c.handLimit}: tap ${c.owe} of your resources to give them up.`
				: 'Players holding too many cards give up half.';
		case 'robber':
			if (!c.myTurn) return 'The robber stops a hex producing and its mover takes a card.';
			return c.robberPicking
				? 'Pick whose hand to draw a card from.'
				: 'Tap a marked hex: it stops producing, and you take a card from a player beside it.';
		case 'roads':
			return c.myTurn ? 'Tap marked sides to place them free.' : '';
		case 'main':
			if (c.myTurn) {
				if (c.mode)
					return `Tap a marked ${c.mode === 'road' ? 'side' : 'corner'}, or tap ${c.mode === 'road' ? 'Road' : c.mode === 'settlement' ? 'Settlement' : 'City'} again to stop.`;
				if (c.second)
					return c.isAsh
						? 'No roll and no trades with players: build, improve, use guards, trade with the bank.'
						: 'No roll and no trades with players: build, or trade with the bank.';
				return c.buildable.length
					? 'Press it in Build.'
					: 'Trade for what you need, or end your turn.';
			}
			if (c.toMe) return 'Accept, counter or decline it in Offers.';
			if (c.second) return 'A second turn: only bank trades.';
			return `You can offer ${c.name(c.pub.current)} a trade while it is their turn.`;
		case 'pick':
			return c.veinOwed ? 'Each ember vein next to you pays a resource you choose.' : '';
	}
	return '';
}

export function stepsOf(c: PromptCtx): TrackPhase[] {
	if (!c.myTurn) return [];
	const phase = phaseOf(c);
	if (phase === 'opening') {
		const v = c.openingCorner === null;
		return [
			{ label: placesCity(c.pub) ? 'City' : 'Settlement', state: v ? 'now' : 'done' },
			{ label: c.isTide ? 'Road or ship' : 'Road', state: v ? undefined : 'now' }
		];
	}
	if (c.second)
		return phase === 'main' ? [{ label: 'Build', state: 'now' }, { label: 'End turn' }] : [];
	// A 7's discards and the robber belong to the roll; roads, answers and picks to the turn.
	const rolling = ['roll', 'discard', 'robber'].includes(phase);
	if (!rolling && !['main', 'roads', 'answer', 'pick'].includes(phase)) return [];
	return [
		{ label: 'Roll', state: rolling ? 'now' : 'done' },
		{
			label: c.isAsh ? 'Build, trade, improve' : 'Trade and build',
			state: rolling ? undefined : 'now'
		},
		{ label: 'End turn' }
	];
}

export function statusOf(c: PromptCtx): Status {
	const { pub, myTurn } = c;
	const cur = c.name(pub.current);
	if (c.pending && myTurn) return turn('Here?'); // the button names the move
	if (c.picking && myTurn) return turn(c.picking);
	if (c.guard) return (myTurn ? turn : wait)(`Your ${c.guard.name}`);
	if (c.composing) return turn('Make your trade');
	switch (phaseOf(c)) {
		case 'opening':
			if (c.opening)
				return turn(
					c.openingCorner === null
						? placesCity(pub)
							? 'Place your city'
							: `Place your ${(pub.openingStep ?? 0) < pub.seats ? 'first' : 'second'} settlement`
						: c.isTide
							? `Now its ${c.seaRoute ? 'ship' : 'road'}: pick a side`
							: 'Now its road: pick a side'
				);
			return wait(`${cur} is placing a ${placing(pub)}`);
		case 'roll': {
			if (myTurn) return turn(c.canClaim ? 'You can win: show your relics' : 'Your turn: roll');
			const ash = pub.ashfleet;
			if (c.isAsh && ash && ash.fleet + 1 >= ash.fleetSteps)
				return wait(`${cur}'s turn: one more ship and the fleet lands`);
			return wait(`${cur}'s turn`);
		}
		case 'discard':
			if (c.owe) return turn(`Discard ${c.owe} cards`);
			return wait(`Waiting for ${c.others} to discard`);
		case 'robber':
			if (myTurn)
				return turn(
					c.robberPicking
						? 'Whom do you take a card from?'
						: c.isTide
							? 'Move the robber, or the corsair at sea'
							: 'Move the robber'
				);
			return wait(`${cur} is moving the ${c.isTide ? 'robber or the corsair' : 'robber'}`);
		case 'roads': {
			const n = pub.freeRoads;
			if (myTurn)
				return turn(
					c.isTide
						? `Place ${n} free ${n === 1 ? 'road or ship' : 'roads or ships'}`
						: `Place ${n} free ${n === 1 ? 'road' : 'roads'}`
				);
			return wait(`${cur} is laying roads`);
		}
		case 'main':
			if (myTurn) {
				if (c.canClaim) return turn('You can win: show your relics');
				if (c.mode) return turn(`Place a ${c.mode}`);
				if (c.pickLine) return turn(c.pickLine);
				if (c.isAsh && c.heldProgress > HELD_LIMIT)
					return turn(`Play or put back progress cards down to ${HELD_LIMIT}`);
				return turn(c.second ? 'Your second turn' : canBuildLine(c.buildable));
			}
			if (c.second) return wait(`${cur} takes a second turn`);
			if (c.toMeByName) return turn(`${cur} made you an offer`);
			if (c.toMe) return turn(`${cur} asks who wants a trade`);
			return wait(`${cur} is trading and building`);
		case 'answer':
			return c.ashStatus();
		case 'pick':
			if (c.veinOwed) return turn(`Ember vein: take ${c.veinOwed} of your choice`);
			return wait(`Waiting for ${c.others} to choose from an ember vein`);
		case 'over':
			return wait('Game over');
	}
	return work('…');
}
