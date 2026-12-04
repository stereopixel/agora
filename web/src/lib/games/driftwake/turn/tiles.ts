/** The tiles on your mat: what a turn always offers (answers are in the prompt bar). Pure. */
import type { ActionItem } from '#lib/design/ActionBar.svelte';
import type { Action, PublicView } from '#lib/engine/driftwake.js';
import { RULES } from '../data.js';
import { ofType } from '../plan.js';
import type { ChooserState, TapMode } from '../table.types.js';
import { buyChoices, hireChoices, moduleChoices } from './taps.js';

export interface TileContext {
	pub: PublicView;
	mine: PublicView['players'][number];
	legal: Action[];
	captain: boolean;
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
	/** The same for a Yard mode; an open chooser stays. */
	yardMode: (mode: TapMode) => void;
	noMode: () => void;
	choose: (chooser: ChooserState) => void;
}

export function actionTiles(c: TileContext, h: TileHandlers): ActionItem[] {
	const { pub, mine, legal, captain, myMove, onFloor, mode } = c;
	const phase = pub.phase;
	const why = (has: boolean, need: string, when: boolean): string | null => {
		if (c.busy) return 'Wait for the table';
		if (!when) return need;
		return has ? null : need;
	};
	const planning = captain && phase === 'planning' && myMove;
	const notPlanning = captain ? 'Only while you plan your turn' : 'Only the Captain picks a job';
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
		'Take a job alone',
		'play',
		'free',
		ofType(legal, 'solo').length > 0,
		planning ? 'No job you can take' : notPlanning
	);
	target(
		'negotiate',
		'Negotiate a job',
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
		'Swap a job',
		'swap',
		'1 Scrip',
		ofType(legal, 'swapJob').length > 0,
		planning ? (pub.swapped ? 'Once a turn' : 'Needs 1 Scrip') : notPlanning
	);
	out.push({
		id: 'module',
		label: 'Use a module',
		icon: 'spark',
		cost: 'free',
		opens: true,
		why: why(
			ofType(legal, 'use').length > 0,
			onFloor ? 'No module can be used now' : 'Only on the floor in a job',
			onFloor
		),
		onclick: () => h.choose(moduleChoices(legal, mine.modules))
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
					? captain
						? 'Your share can’t pay for one'
						: 'Only the Captain hires'
					: 'Only on the floor in a job',
				onFloor
			),
			onclick: () => h.choose(hireChoices(pub, legal, c.face))
		});
	const buying = phase === 'buying' && captain && myMove;
	out.push({
		id: 'buy',
		label: 'Buy',
		icon: 'plus',
		cost: 'its cost',
		opens: true,
		why: why(
			ofType(legal, 'buyModule').length + ofType(legal, 'buyCrew').length > 0,
			buying ? 'Not enough Scrip' : 'Only in your Buying step',
			buying
		),
		onclick: () => {
			h.noMode();
			h.choose(buyChoices(pub, legal));
		}
	});
	out.push({
		id: 'swapYard',
		label: 'Swap the Yard',
		icon: 'swap',
		cost: '1 Scrip',
		why: why(
			ofType(legal, 'swapModule').length + ofType(legal, 'swapCrew').length > 0,
			buying ? (pub.swapped ? 'Once a turn' : 'Needs 1 Scrip') : 'Only in your Buying step',
			buying
		),
		on: mode === 'swapYard',
		onclick: () => h.yardMode('swapYard')
	});
	if (pub.mode === 'solo')
		out.push({
			id: 'clear',
			label: 'Clear a module',
			icon: 'trash',
			cost: 'free',
			why: why(
				ofType(legal, 'clear').length > 0,
				buying ? 'Only modules that mention allies' : 'Only in your Buying step',
				buying
			),
			on: mode === 'clear',
			onclick: () => h.yardMode('clear')
		});
	return out;
}
