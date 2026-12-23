/**
 * How a city's buildings are drawn in the room it has, so nothing scrolls and nothing is cut off:
 * with their paintings, with their names, as marks alone, or counted by family. Pure.
 */
export type Density = 'pictures' | 'names' | 'marks' | 'counts';

/** The least width and the height one slab needs, in CSS pixels, gaps included. */
const SLAB: Record<Exclude<Density, 'counts'>, [w: number, h: number]> = {
	pictures: [160, 63],
	names: [118, 49],
	marks: [72, 49]
};

/** The roomiest way `n` buildings fit in `w` by `h`; before it is measured, the one it starts at. */
export function densityFor(
	n: number,
	w: number,
	h: number,
	from: 'pictures' | 'names' = 'pictures'
): Density {
	const levels = (['pictures', 'names', 'marks'] as const).slice(from === 'names' ? 1 : 0);
	if (!w || !h) return levels[0];
	const fits = levels.find((d) => {
		const cols = Math.floor((w + 5) / SLAB[d][0]);
		return cols > 0 && Math.ceil(n / cols) * SLAB[d][1] <= h + 5;
	});
	return fits ?? 'counts';
}
