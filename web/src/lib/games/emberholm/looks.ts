/** How a good or a card reads in the updates you keep: a glyph in its colour. */
import { GOODS } from '#lib/engine/emberholm.js';
import { TRACK_NAMES } from '#lib/engine/ashfleet.js';
import type { NewsPart } from '../news.js';
import { GOOD_VARS, RESOURCE_ICONS, TRACK_ICONS, EH } from './symbols.js';
import type { Part } from './flow.js';

export type PartLook = Omit<NewsPart, 'n' | 'label'> & { label: string };

/** How a part of a transfer looks: a good's glyph in its colour, or a card. */
export function partLook(p: Part): PartLook {
	const many = Math.abs(p.n) !== 1;
	if ('good' in p)
		return {
			color: `var(${GOOD_VARS[p.good]})`,
			icon: RESOURCE_ICONS[p.good],
			label: `${Math.abs(p.n)} ${GOODS[p.good]}`
		};
	if (p.card === 'shield')
		return {
			color: 'var(--accent)',
			icon: EH.of.shield.glyph.d,
			card: true,
			label: `${Math.abs(p.n)} Shield${many ? 's' : ''}`
		};
	if (p.card === 'dev' || p.card === 'hidden')
		return {
			color: 'var(--back-a)',
			card: true,
			label: `${Math.abs(p.n)} ${p.card === 'dev' ? 'development ' : ''}card${many ? 's' : ''}`
		};
	return {
		color: `var(--ash-${p.card})`,
		icon: TRACK_ICONS[p.card],
		card: true,
		label: `a ${TRACK_NAMES[p.card]} card`
	};
}
