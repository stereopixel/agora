/** A seat's mat at a Dustreach table: score, stores, units and cubes, from the public view. */
import type { Mat } from '#lib/design/table/mat.js';
import type { PublicView } from '#lib/engine/dustreach.js';
import { RULES } from './data.js';

/** One-stroke pictures for the stats, on a 24 grid (the board's fuller ones are `Glyph.svelte`). */
const GLYPHS = {
	coal: { viewBox: '0 0 24 24', d: 'M4 14l3-8 6-3 7 5-1 8-7 3-6-3z' },
	iron: { viewBox: '0 0 24 24', d: 'M2 18l3-9h14l3 9zM5 9l2-4h10l2 4' },
	gold: { viewBox: '0 0 24 24', d: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8v8M9 12h6' },
	phosphate: { viewBox: '0 0 24 24', d: 'M12 2l7 8-7 12-7-12zM5 10h14' },
	units: { viewBox: '0 0 24 24', d: 'M12 2l8 3v6c0 5-4 9-8 11-4-2-8-6-8-11V5zM9 12l3-4 3 4' },
	farm: { viewBox: '0 0 24 24', d: 'M3 11l9-7 9 7M5 10v10h14V10M10 20v-6h4v6' },
	day: { viewBox: '0 0 24 24', d: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2' },
	cubes: { viewBox: '0 0 24 24', d: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9' }
} as const;

export function matFor(pub: PublicView, seat: number): Mat {
	const p = pub.players[seat];
	const hq = RULES.cubes - p.boxes.reduce((a, b) => a + b, 0);
	const farms = pub.hexes.filter((h) => h.farm?.seat === seat);
	const live = farms.filter((h) => !h.farm?.blighted).length;
	const units = p.units.reduce((a, b) => a + b, 0);
	const stat = (id: string, label: string, value: number, glyph: keyof typeof GLYPHS) => ({
		id,
		label,
		value,
		glyph: GLYPHS[glyph]
	});
	return {
		seat,
		score: pub.scores[seat],
		scoreLabel: 'points',
		points: [
			{ label: 'Farms', points: live * 2 },
			{ label: 'Phosphate', points: p.stock[3] * 3 },
			{ label: 'Tokens and slain Sleepers', points: p.claimedVp }
		],
		scoreNote: 'Farms 2, phosphate 3, slain Sleepers and cards add up at the end.',
		piles: [],
		stats: [
			stat('coal', `${RULES.goods[0]} for railways`, p.stock[0], 'coal'),
			stat('iron', `${RULES.goods[1]} for railways`, p.stock[1], 'iron'),
			stat('gold', 'Gold', p.stock[2], 'gold'),
			stat('phos', 'Phosphate (3 points each)', p.stock[3], 'phosphate'),
			stat('farms', `Farms (${live} alive, ${farms.length - live} blighted)`, live, 'farm'),
			stat('day', 'Day on the time track (the lowest acts)', pub.pos[seat], 'day'),
			stat('units', 'Units in the Barracks', units, 'units'),
			stat('cubes', 'Cubes in HQ', hq, 'cubes')
		],
		badges: p.cards.map((c) => RULES.personalities[c].name)
	};
}
