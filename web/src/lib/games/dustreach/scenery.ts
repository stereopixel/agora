/**
 * Rocks and dune crests on the wasteland round the continent, so the desert that fills the stage
 * reads as land. Fixed by each hex's place (no randomness between renders) and sparse. Pure.
 */
export interface Mark {
	x: number;
	y: number;
	kind: 'rocks' | 'dune';
	/** Size, in hex radii. */
	s: number;
}

export function scenery(hexes: readonly { x: number; y: number }[]): Mark[] {
	return hexes.flatMap((h) => {
		const seed = Math.abs(Math.round(h.x * 31 + h.y * 17 + h.x * h.y * 7));
		const roll = seed % 9;
		if (roll > 2) return [];
		return [
			{
				x: h.x + ((seed % 5) - 2) * 0.12,
				y: h.y + ((seed % 3) - 1) * 0.15,
				kind: roll === 0 ? ('rocks' as const) : ('dune' as const),
				s: 0.8 + (seed % 4) * 0.12
			}
		];
	});
}
