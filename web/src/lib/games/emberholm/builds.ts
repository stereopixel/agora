/** The Build list's rows: what `actions.ts` needs, read off the table's controllers. */
import type { ActionItem } from '#lib/design/action.js';
import type { Counts, PublicView } from '#lib/engine/emberholm.js';
import { actionItems } from './actions.js';
import type { AshUi } from './ashfleet/controller.svelte.js';
import { palisadeWhy, raiseWhy, type AshCtx } from './ashfleet/reasons.js';
import type { Moves } from './moves.svelte.js';
import type { TableUi } from './table-ui.js';
import type { TideUi } from './tidewild/controller.svelte.js';
import type { Tutor } from './tutor.svelte.js';

interface BuildsCtx {
	pub: PublicView;
	me: number;
	/** The phase the list goes by. */
	phase: string;
	busy: boolean;
	have: Counts;
	canBuy: boolean;
	isTide: boolean;
	/** Set when the table plays Ashfleet. */
	ash: AshCtx | null;
	moves: Moves;
	ashUi: AshUi;
	tideUi: TideUi;
	tutor: Tutor;
}

export function buildRows(c: BuildsCtx): ActionItem[] {
	const { pub, moves, ash, ashUi, tideUi, tutor } = c;
	const goal = pub.tidewild?.goal;
	/** Starting one build puts every other half-made one down. */
	const solo = (keep: TableUi | null, go: () => void) => () => (moves.solo(keep), go());
	return actionItems({
		phase: c.phase,
		myTurn: pub.current === c.me && pub.phase !== 'over',
		main: moves.main,
		busy: c.busy,
		have: c.have,
		canBuy: c.canBuy,
		isAsh: !!ash,
		isTide: c.isTide,
		mode: moves.mode,
		targets: (m) => moves.targetsFor(m),
		startMode: (m) => tutor.guard('mode', m, () => moves.startMode(m)),
		buy: () => tutor.guard('buy', true, () => moves.buy(), true),
		ash: ash && {
			raise: { why: raiseWhy(ash), go: solo(ashUi, () => ashUi.raise()) },
			palisade: { why: palisadeWhy(ash), go: solo(ashUi, () => ashUi.palisade()) },
			raising: ashUi.target?.kind === 'raise',
			placing: ashUi.target?.kind === 'palisade'
		},
		tide: c.isTide
			? {
					canShip: tideUi.canShip,
					canMove: tideUi.movable.length > 0,
					canWork: tideUi.canWork,
					raidable: tideUi.raidHexes.length > 0,
					goal: goal?.goal === 'works' || goal?.goal === 'keeps' ? goal.goal : null,
					raided: goal?.goal === 'keeps' ? !!goal.raided : false,
					target: tideUi.target?.kind ?? null,
					ship: solo(tideUi, () => tideUi.ship()),
					move: solo(tideUi, () => tideUi.move()),
					work: solo(null, () => tideUi.work()),
					raid: solo(tideUi, () => tideUi.raid())
				}
			: null
	});
}
