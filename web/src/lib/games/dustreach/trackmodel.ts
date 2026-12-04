/**
 * The day strip as data: one cell per space with its place between dawn and night, the Sleepers'
 * zone and its lit spaces, and where each disc stands (discs sharing a space fan upward, the seat
 * to act nearest the strip). Pure, so a test checks it and the strip only draws it.
 */
export interface TrackInput {
	pos: number[];
	old: number;
	turn: number | null;
}
export interface TrackRules {
	trackEnd: number;
	sleeperStart: number;
}

export interface Cell {
	i: number;
	/** 0 at dawn to 1 at night. */
	t: number;
	/** In the Sleepers' zone (the Sleepers' disc starts here). */
	zone: boolean;
	/** Reaching it draws a Revelation (every second space from 24 to 52, R8.2). */
	lit: boolean;
	/** The cell is labelled with its number. */
	label: boolean;
}
export interface Disc {
	seat: number;
	cell: number;
	/** 0 nearest the strip. */
	level: number;
	active: boolean;
}

export function cells(r: TrackRules): Cell[] {
	return Array.from({ length: r.trackEnd + 1 }, (_, i) => ({
		i,
		t: i / r.trackEnd,
		zone: i >= r.sleeperStart,
		lit: i >= 24 && i < r.trackEnd && i % 2 === 0,
		label: i % 5 === 0 || i === r.trackEnd
	}));
}

export function discs(p: TrackInput, r: TrackRules): Disc[] {
	const at = p.pos.map((pos, seat) => ({ seat, cell: Math.min(pos, r.trackEnd) }));
	const out: Disc[] = [];
	for (const d of at) {
		const same = at.filter((o) => o.cell === d.cell);
		// the seat to act goes first (nearest the strip), the rest by seat
		const order = [...same].sort(
			(a, b) => Number(b.seat === p.turn) - Number(a.seat === p.turn) || a.seat - b.seat
		);
		out.push({
			seat: d.seat,
			cell: d.cell,
			level: order.findIndex((o) => o.seat === d.seat),
			active: d.seat === p.turn
		});
	}
	return out;
}
