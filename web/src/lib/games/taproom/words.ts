/**
 * What the prompt bar says at a Taproom table, from the view and what you have in hand. Pure.
 */
import type { PromptStep } from '#lib/design/Prompt.svelte';
import type { PublicView } from '#lib/engine/taproom.js';
import { TURN_TRACK } from './data.js';
import type { Mode } from './planner.svelte.js';

export interface Ctx {
	pub: PublicView;
	me: number;
	busy: boolean;
	mode: Mode | null;
	/** Something is waiting for its confirm. */
	staged: boolean;
	/** A loose die is picked up. */
	holding: boolean;
	/** The die in hand fits no space right now. */
	stuck?: boolean;
	/** A coaster die is picked. */
	picked: boolean;
	myMove: boolean;
	name: (seat: number) => string;
}

/** The headline for your own move. */
export function myTurnText(c: Ctx): string {
	const { pub } = c;
	switch (pub.phase) {
		case 'bonus':
			return pub.turn === 8 ? 'Flip any tile for free' : `Evening ${pub.turn}: choose your bonus`;
		case 'draw':
			return 'Keep these cards, or draw again?';
		case 'draft':
			return c.picked ? 'Take this die' : 'Pick a die from the coaster';
		case 'plan':
			return c.holding ? 'Where does it go?' : 'Plan your dice';
		case 'serve':
			if (c.staged) return 'Confirm your move';
			if (pub.players[c.me].denied > 0) return 'Service Denied: send a guest away';
			return 'Serve your guests';
		default:
			return 'Your move';
	}
}

export function promptHint(c: Ctx): string {
	const { pub } = c;
	if (c.busy) return '';
	if (!c.myMove) {
		if (pub.phase === 'draft') return 'Everyone picks a die and passes the coaster on.';
		if (pub.phase === 'plan') return 'Everyone plans at once; serving goes round the table.';
		return 'Eight evenings; the most points in your deck wins.';
	}
	switch (pub.phase) {
		case 'bonus':
			return TURN_TRACK[pub.turn - 1]?.text ?? '';
		case 'draw':
			return 'Redo costs a Counter Guest: you draw the whole turn again.';
		case 'draft':
			return 'Tap a die on your coaster, then take it. The rest pass left.';
		case 'plan':
			return c.holding
				? c.stuck
					? 'That die fits nowhere right now. Put it back, or press Ready to leave it.'
					: 'Tap a glowing space. A Dishwasher can lift a die by one.'
				: 'Tap a die, then a space. Tap a placed die to take it back.';
		case 'serve':
			if (c.staged) return 'Press Confirm, or Back to change your mind.';
			if (c.mode === 'buy') return 'Tap a glowing Tavern card pile. One of each type a turn.';
			if (c.mode === 'recruit') return 'Tap a glowing Guest. One a turn.';
			if (c.mode === 'upgrade') return 'Tap a glowing tile on your tavern.';
			if (c.mode === 'nobles') return 'Choose how many Nobles to recruit.';
			return 'Tap a die on the board to collect. Spend Thalers and Beer in any order.';
		default:
			return '';
	}
}

export function promptSteps(pub: PublicView): PromptStep[] {
	const at = {
		bonus: 0,
		draw: 1,
		roll: 2,
		draft: 2,
		plan: 3,
		serve: 4
	}[pub.phase as string];
	if (at === undefined) return [];
	return ['Bonus', 'Draw', 'Dice', 'Plan', 'Serve'].map((label, i) => ({
		label,
		now: i === at,
		done: i < at
	}));
}

/** What another seat is doing, for its mat. */
export function oppStatus(pub: PublicView, seat: number, waiting: number[]): string | null {
	switch (pub.phase) {
		case 'bonus':
			return pub.chosen[seat] ? 'Chosen' : 'Choosing';
		case 'draft':
			return pub.picked[seat] ? 'Picked' : 'Picking';
		case 'plan':
			return pub.ready[seat] ? 'Ready' : 'Planning';
		case 'serve':
			return pub.serving === seat ? 'Serving' : null;
		case 'draw':
			return waiting.includes(seat) ? 'Drawing' : 'Drawn';
		default:
			return null;
	}
}
