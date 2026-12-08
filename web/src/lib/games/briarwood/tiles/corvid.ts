/** The Corvid Conspiracy's tiles: Birdsong, Daylight's plots and Exposure (UNDERWORLD.md UW11). Pure. */
import type { ActionItem } from '#lib/design/ActionBar.svelte';
import type { Plot } from '#lib/engine/briarwood.js';
import { ofType } from '../plan.js';
import { supplyOf } from '../underworld.js';
import type { Kit } from './kit.js';

export const PLOT_NAME: Record<Plot, string> = {
	bomb: 'Bomb',
	snare: 'Snare',
	extortion: 'Extortion',
	raid: 'Raid'
};
export const PLOT_TEXT: Record<Plot, string> = {
	bomb: 'Flipped: removes every enemy piece in its glade, then itself.',
	snare: 'Face up: enemy pieces can’t be placed in or moved from its glade.',
	extortion:
		'Flipped: take a random card from each enemy there. Face up it draws you a card at Dusk.',
	raid: 'Removed: a warrior in each next-door glade.'
};
export const PLOTS: Plot[] = ['bomb', 'snare', 'extortion', 'raid'];

export function corvidTiles(k: Kit): ActionItem[] {
	const { pub, legal, stage, priv } = k;
	if (!pub.corvid) return [];
	const dawn = stage?.type === 'dawn';
	const day = stage?.type === 'day' || (stage?.type === 'dusk' && stage.step === 0);
	const has = (t: Parameters<typeof ofType>[1]) => ofType(legal, t).length > 0;
	const birdsong = (ok: boolean, need: string) => (dawn ? (ok ? '' : need) : 'In your Dawn');
	const daylight = (ok: boolean, need: string) => (day ? (ok ? '' : need) : 'In your Day');
	const plots = priv?.plots ?? [];
	return [
		k.mode_(
			'flip',
			'Flip',
			'any number',
			has('flip'),
			birdsong(has('flip'), 'Needs a face-down plot in a glade with your warriors'),
			'spark',
			'any'
		),
		k.mode_(
			'muster',
			'Recruit',
			'a card, once',
			has('muster'),
			birdsong(has('muster'), 'Once a turn, with a card'),
			'users',
			'any'
		),
		k.mode_('march', 'Move', '1 action', has('march'), daylight(has('march'), 'Nothing can move')),
		k.mode_(
			'battle',
			'Battle',
			'1 action',
			has('battle'),
			daylight(has('battle'), 'No enemy beside your warriors')
		),
		...PLOTS.filter((p) => supplyOf(plots, p).length > 0).map((p) =>
			k.mode_(
				`scheme-${p}`,
				`Plot: ${PLOT_NAME[p]}`,
				`${supplyOf(plots, p).length} left`,
				ofType(legal, 'scheme').some((a) => supplyOf(plots, p).some((s) => s.card === a.plot)),
				daylight(
					false,
					'Needs warriors to give up in a glade with no plot, and a plot of this kind left'
				),
				'plus'
			)
		),
		k.mode_(
			'trick',
			'Trick',
			'1 action',
			has('trick'),
			daylight(has('trick'), 'Needs two plots on the map, both face up or both face down'),
			'play'
		)
	];
}
