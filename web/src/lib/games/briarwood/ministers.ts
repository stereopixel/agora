/** The Duchy's ministers as its board shows them: rank by rank, and what pressing one does. Pure. */
import type { ActionItem } from '#lib/design/action.js';
import type { Duchy, Minister } from '#lib/engine/briarwood.js';
import { MINISTER_NAME, MINISTER_RANK, SWAY_CARDS, SWAY_POINTS } from './underworld.js';

export type MinisterItem = Pick<ActionItem, 'id' | 'label' | 'why' | 'on' | 'onclick'>;

/** What each does, short enough for its place on the board. */
export const MINISTER_DOES: Record<Minister, string> = {
	foremole: 'Build, any card',
	captain: 'A battle',
	marshal: 'A move',
	brigadier: '2 moves or battles',
	banker: 'Cards for points',
	mayor: 'Copies another',
	duchessOfMud: '2 pts, all tunnels',
	baronOfDirt: '1 pt per market',
	earlOfStone: '1 pt per citadel'
};

const RANKS = [
	{ id: 'squire', name: 'Squires' },
	{ id: 'noble', name: 'Nobles' },
	{ id: 'lord', name: 'Lords' }
] as const;

/** The three ranks: what one of them takes to sway, what it scores, and the crowns left. */
export const ranksOf = (d: Duchy) =>
	RANKS.map((r, i) => ({
		...r,
		cards: SWAY_CARDS[r.id],
		points: SWAY_POINTS[r.id],
		crowns: d.crowns[i],
		ministers: (Object.keys(MINISTER_RANK) as Minister[]).filter((m) => MINISTER_RANK[m] === r.id)
	}));

/** The minister an action belongs to. */
const ministerOf = (id: string) => id.match(/^(?:min[~:]|sway-)([A-Za-z]+)/)?.[1] ?? null;

/** A minister as one button, over every action it stands for now. */
export function ministerItem(
	m: Minister,
	tiles: ActionItem[],
	asked: string | null,
	press: (title: string, ids: string[]) => void
): MinisterItem | null {
	const mine = tiles.filter((t) => ministerOf(t.id) === m);
	if (!mine.length) return null;
	const title = MINISTER_NAME[m];
	return {
		id: `minister-${m}`,
		label: title,
		why: mine.some((t) => !t.why) ? null : mine[0].why,
		on: asked === title || mine.some((t) => t.on),
		onclick: () =>
			press(
				title,
				mine.map((t) => t.id)
			)
	};
}
