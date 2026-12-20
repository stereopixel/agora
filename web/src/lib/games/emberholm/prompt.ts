/**
 * What Emberholm's prompt bar says: the status line (your move or whose), the hint under it, and
 * the turn's steps. Pure: the table gathers what they read into a {@link PromptCtx}.
 */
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
	canClaim: boolean;
	owe: number;
	discardPicked: number;
	handLimit: number;
	robberPicking: boolean;
	veinOwed: number;
	/** Offers waiting on you, and whether one names you. */
	toMe: number;
	toMeByName: boolean;
	pickLine: string | null;
	/** Answering an offer: on wide windows beside the board, else below. */
	wide: boolean;
	heldProgress: number;
	/** The seats the table waits on, as "Ada and Basil". */
	others: string;
	name: (s: number) => string;
	/** Ashfleet's status while the fleet or a card asks something. */
	ashStatus: () => Status;
}

const phaseOf = (c: PromptCtx) => c.pub.phase;

export function hintOf(c: PromptCtx): string {
	if (c.busy) return '';
	if (c.pending && c.myTurn) return `Or press ${c.pending}. Cancel to pick another spot.`;
	if (c.picking && c.myTurn) return 'Tap a glowing spot on the island.';
	switch (phaseOf(c)) {
		case 'opening':
			if (!c.opening)
				return 'Each player places a settlement and a road, then a second pair in reverse order.';
			return c.openingCorner === null
				? 'Tap a glowing corner. Settlements need at least two sides between them.'
				: `Tap a glowing side next to your settlement.${c.routeChoice ? ' Switch to a ship with the button.' : ''}`;
		case 'roll':
			if (c.myTurn)
				return c.canClaim
					? 'Your relics make enough points: show them to win now.'
					: 'Every hex showing the number pays the settlements and cities around it.';
			return 'When they roll, every hex with that number pays its neighbours, you included.';
		case 'discard':
			return c.owe
				? `Over ${c.handLimit} cards: tap ${c.owe} of your resources to give them up.`
				: 'Players holding too many cards give up half.';
		case 'robber':
			if (!c.myTurn) return 'The robber stops a hex producing and its mover takes a card.';
			return c.robberPicking
				? 'Pick whose hand to draw a card from.'
				: 'Tap a glowing hex: it stops producing, and you take a card from a player beside it.';
		case 'roads':
			return c.myTurn ? 'Tap glowing sides to place them free.' : '';
		case 'main':
			if (c.myTurn) {
				if (c.mode)
					return `Tap a glowing ${c.mode === 'road' ? 'side' : 'corner'}, or tap ${c.mode === 'road' ? 'Road' : c.mode === 'settlement' ? 'Settlement' : 'City'} again to stop.`;
				if (c.second)
					return c.isAsh
						? 'No roll and no trades with players: build, improve, use guards, trade with the bank.'
						: 'No roll and no trades with players: build, or trade with the bank.';
				return 'Build, trade or play a card, then end your turn.';
			}
			if (c.toMe)
				return c.wide
					? 'Answer it on their side of the table, beside the board.'
					: 'Answer it below: accept, counter or decline.';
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
			{ label: 'Settlement', state: v ? 'now' : 'done' },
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
		{ label: c.isAsh ? 'Build, trade, improve' : 'Trade and build', state: rolling ? undefined : 'now' },
		{ label: 'End turn' }
	];
}

export function statusOf(c: PromptCtx): Status {
	const { pub, myTurn } = c;
	const cur = c.name(pub.current);
	if (c.pending && myTurn) return turn('Tap it again to confirm');
	if (c.picking && myTurn) return turn(c.picking);
	switch (phaseOf(c)) {
		case 'opening':
			if (c.opening)
				return turn(
					c.openingCorner === null
						? `Place your ${(pub.openingStep ?? 0) < pub.seats ? 'first' : 'second'} settlement`
						: c.isTide
							? `Now its ${c.seaRoute ? 'ship' : 'road'}: pick a side`
							: 'Now its road: pick a side'
				);
			return wait(`${cur} is placing a settlement`);
		case 'roll': {
			if (myTurn) return turn(c.canClaim ? 'You can win: show your relics' : 'Your turn: roll');
			const ash = pub.ashfleet;
			if (c.isAsh && ash && ash.fleet + 1 >= ash.fleetSteps)
				return wait(`${cur}'s turn: one more ship and the fleet lands`);
			return wait(`${cur}'s turn`);
		}
		case 'discard':
			if (c.owe) return turn(`A 7: discard ${c.owe} (${c.discardPicked} picked)`);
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
				if (c.isAsh && c.heldProgress > 4) return turn('Play or put back progress cards down to 4');
				return turn(c.second ? 'Your second turn' : 'Your turn');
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
