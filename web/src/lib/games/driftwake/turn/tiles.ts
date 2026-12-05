/** The tiles on your mat: what a turn always offers (answers are in the prompt bar). Pure. */
import type { ActionItem } from '#lib/design/ActionBar.svelte';
import type { Action, PublicView } from '#lib/engine/driftwake.js';
import { RULES } from '../data.js';
import { ofType } from '../plan.js';
import type { ChooserState, TapMode } from '../table.types.js';
import { buyChoices, hireChoices, shipPartChoices } from './taps.js';

export interface TileContext {
	pub: PublicView;
	mine: PublicView['players'][number];
	legal: Action[];
	missionLeader: boolean;
	myMove: boolean;
	onFloor: boolean;
	busy: boolean;
	mode: TapMode | null;
	/** A card's face, as this seat knows it. */
	face: (card: number) => number | null;
}

/** What a tile does when pressed. */
export interface TileHandlers {
	/** Turns a mode on or off, dropping what was in hand and any open chooser. */
	tapMode: (mode: TapMode) => void;
	/** The same for a Armory mode; an open chooser stays. */
	armoryMode: (mode: TapMode) => void;
	noMode: () => void;
	choose: (chooser: ChooserState) => void;
}

export function actionTiles(c: TileContext, h: TileHandlers): ActionItem[] {
	const { pub, mine, legal, missionLeader, myMove, onFloor, mode } = c;
	const phase = pub.phase;
	const why = (has: boolean, need: string, when: boolean): string | null => {
		if (c.busy) return 'Wait for the table';
		if (!when) return need;
		return has ? null : need;
	};
	const planning = missionLeader && phase === 'planning' && myMove;
	const notPlanning = missionLeader
		? 'Only while you plan your turn'
		: 'Only the Mission Leader picks a contract';
	const out: ActionItem[] = [];
	const target = (
		id: 'solo' | 'negotiate' | 'swap',
		label: string,
		icon: ActionItem['icon'],
		cost: string,
		has: boolean,
		need: string
	) =>
		out.push({
			id,
			label,
			icon,
			cost,
			why: why(has, need, planning),
			on: mode === id,
			onclick: () => h.tapMode(id)
		});
	target(
		'solo',
		'Take a contract alone',
		'play',
		'free',
		ofType(legal, 'solo').length > 0,
		planning ? 'No contract you can take' : notPlanning
	);
	target(
		'negotiate',
		'Negotiate a contract',
		'users',
		'free',
		ofType(legal, 'negotiate').length > 0,
		planning
			? pub.mode === 'solo'
				? 'Nobody to negotiate with'
				: `${RULES.negotiations} negotiations a turn`
			: notPlanning
	);
	target(
		'swap',
		'Swap a contract',
		'swap',
		'1 Credits',
		ofType(legal, 'swapContract').length > 0,
		planning ? (pub.swapped ? 'Once a turn' : 'Needs 1 Credits') : notPlanning
	);
	out.push({
		id: 'shipPart',
		label: 'Use a ship part',
		icon: 'spark',
		cost: 'free',
		opens: true,
		why: why(
			ofType(legal, 'use').length > 0,
			onFloor ? 'No ship part can be used now' : 'Only on the floor in a contract',
			onFloor
		),
		onclick: () => h.choose(shipPartChoices(legal, mine.shipParts))
	});
	if (pub.mode !== 'crew')
		out.push({
			id: 'hire',
			label: 'Hire a hand',
			icon: 'users',
			cost: 'from your share',
			opens: true,
			why: why(
				ofType(legal, 'hire').length > 0,
				onFloor
					? missionLeader
						? 'Your share can’t pay for one'
						: 'Only the Mission Leader hires'
					: 'Only on the floor in a contract',
				onFloor
			),
			onclick: () => h.choose(hireChoices(pub, legal, c.face))
		});
	const buying = phase === 'buying' && missionLeader && myMove;
	out.push({
		id: 'buy',
		label: 'Buy',
		icon: 'plus',
		cost: 'its cost',
		opens: true,
		why: why(
			ofType(legal, 'buyShipPart').length + ofType(legal, 'buyCrew').length > 0,
			buying ? 'Not enough Credits' : 'Only in your Buying step',
			buying
		),
		onclick: () => {
			h.noMode();
			h.choose(buyChoices(pub, legal));
		}
	});
	out.push({
		id: 'swapArmory',
		label: 'Swap the Armory',
		icon: 'swap',
		cost: '1 Credits',
		why: why(
			ofType(legal, 'swapShipPart').length + ofType(legal, 'swapCrew').length > 0,
			buying ? (pub.swapped ? 'Once a turn' : 'Needs 1 Credits') : 'Only in your Buying step',
			buying
		),
		on: mode === 'swapArmory',
		onclick: () => h.armoryMode('swapArmory')
	});
	if (pub.mode === 'solo')
		out.push({
			id: 'clear',
			label: 'Clear a ship part',
			icon: 'trash',
			cost: 'free',
			why: why(
				ofType(legal, 'clear').length > 0,
				buying ? 'Only ship parts that mention allies' : 'Only in your Buying step',
				buying
			),
			on: mode === 'clear',
			onclick: () => h.armoryMode('clear')
		});
	return out;
}
