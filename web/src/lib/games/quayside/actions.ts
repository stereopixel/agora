/**
 * The three moves of a Quayside year as the action bar lists them, all game: what each says
 * about itself and, when it can't be done now, why. Pure: the table adds what tapping does.
 */
import type { Phase } from '#lib/engine/quayside.js';

/** What the bar needs to know. */
export interface ActionState {
	phase: Phase;
	/** You may still choose your deeds. */
	canKeep: boolean;
	/** Deeds chosen so far, and how many to choose. */
	keeping: number;
	keep: number;
	/** You may still plan your shops. */
	canBuild: boolean;
	/** Shops in your plan. */
	planned: number;
	/** A tile or a lot is picked for the plan. */
	picking: boolean;
	/** The offer form is open, and you've said you're done trading. */
	offering: boolean;
	amDone: boolean;
}

export interface ActionSpec {
	id: 'keep' | 'trade' | 'build';
	label: string;
	icon: 'cards' | 'swap' | 'plus';
	note: string;
	on: boolean;
	opens?: boolean;
	emphasis?: 'primary' | 'secondary';
	/** Null: it can be done now. */
	why: string | null;
	/** A few words on the tile when it is blocked. */
	short: string;
}

export function actionsFor(s: ActionState): ActionSpec[] {
	const early = s.phase === 'dealing' || s.phase === 'keeping';
	const trading = s.phase === 'trading';
	return [
		{
			id: 'keep',
			label: 'Keep deeds',
			icon: 'cards',
			note: s.canKeep ? `${s.keeping}/${s.keep}` : '',
			on: s.canKeep && s.keeping < s.keep,
			emphasis: 'primary',
			why: s.canKeep
				? s.keeping === s.keep
					? null
					: `Choose ${s.keep} deeds first`
				: early
					? 'The deeds are being dealt'
					: 'You already chose your deeds',
			short: s.canKeep ? `Choose ${s.keep}` : 'Chosen'
		},
		{
			id: 'trade',
			label: 'Trade',
			icon: 'swap',
			note: trading ? 'offer' : '',
			on: trading && s.offering,
			opens: true,
			why: trading
				? s.amDone
					? 'You said you are done trading'
					: null
				: early
					? 'Trading opens once everyone has chosen deeds'
					: 'Trading is over for this year',
			short: trading ? 'Done' : 'Not now'
		},
		{
			id: 'build',
			label: 'Build',
			icon: 'plus',
			note: s.canBuild && s.planned ? `${s.planned} planned` : '',
			on: s.canBuild && s.picking,
			emphasis: 'primary',
			why: s.canBuild
				? s.planned
					? null
					: 'Pick a tile, then one of your empty lots'
				: s.phase === 'building'
					? 'Your shops are sent'
					: 'Building opens after trading',
			short: s.canBuild ? 'Plan a shop' : 'Not now'
		}
	];
}
