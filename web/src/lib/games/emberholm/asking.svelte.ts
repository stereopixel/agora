/**
 * What the bar says: the story's step while one is told, else what the table needs now. It gathers
 * what `prompt.ts` reads from the table's controllers; the words are all there.
 */
import type { Director } from '#lib/design/motion/director.svelte.js';
import type { PublicView } from '#lib/engine/emberholm.js';
import { list, wait, work, type Status, type TableWatch } from '../watch.svelte.js';
import type { AshUi } from './ashfleet/controller.svelte.js';
import { guardName } from './explain.js';
import type { Hand } from './hand.svelte.js';
import { readyGuards } from './marks.js';
import { handLimitOf } from './mat.js';
import type { Moves } from './moves.svelte.js';
import { hintOf, statusOf, stepsOf, type PromptCtx } from './prompt.js';
import type { Seen } from './story.js';
import { ASK_WAITING, askTurn } from './table.logic.js';
import type { Trade } from './trade.svelte.js';

type Ash = NonNullable<PublicView['ashfleet']>;

export interface AskingGet {
	watch: TableWatch;
	director: Director<Seen>;
	/** The story holds the bar. */
	telling: boolean;
	pub: PublicView | null;
	me: number;
	myTurn: boolean;
	moves: Moves;
	ashUi: AshUi;
	trade: Trade;
	held: Hand;
	/** Your guard tapped on the board, while it can act. */
	guard: Ash['guards'][number] | null;
	/** What you can pay for in Build now. */
	buildable: string[];
	heldProgress: number;
}

export class Asking {
	readonly #get: () => AskingGet;
	constructor(get: () => AskingGet) {
		this.#get = get;
	}

	readonly #ctx = $derived.by((): PromptCtx | null => {
		const { watch, pub, me, myTurn, moves, ashUi, trade, held, guard, ...rest } = this.#get();
		if (!pub) return null;
		const others = list(watch.waiting.map(watch.name));
		return {
			pub,
			me,
			myTurn,
			busy: watch.rs.busy,
			isAsh: pub.expansions.includes('ashfleet'),
			isTide: pub.expansions.includes('tidewild'),
			second: trade.second,
			pending: moves.pending.last?.label ?? null,
			picking: moves.picking?.prompt ?? null,
			opening: moves.opening,
			openingCorner: moves.openingCorner,
			routeChoice: moves.routeChoice,
			seaRoute: moves.seaRoute,
			mode: moves.mode,
			guard: guard && {
				name: guardName(guard.rank, guard.active).toLowerCase(),
				active: guard.active,
				idle: !readyGuards(ashUi.moves).includes(ashUi.picked!)
			},
			composing: trade.open,
			buildable: rest.buildable,
			canClaim: held.canClaim,
			owe: held.owe,
			handLimit: handLimitOf(pub, me),
			robberPicking: moves.robberHex !== null,
			veinOwed: held.veinOwed,
			toMe: trade.book.toMe.length,
			toMeByName: trade.book.toMe.some((o) => o.to === me),
			pickLine: trade.book.pickLine,
			heldProgress: rest.heldProgress,
			others,
			name: watch.name,
			ashStatus: () => this.#ashStatus(others)
		};
	});

	/** A7: what the table waits on in Ashfleet, for you or for others. */
	#ashStatus(others: string): Status {
		const { ashUi, pub, watch } = this.#get();
		if (ashUi.ask) return askTurn(ashUi.ask, watch.name);
		const what = pub?.ashfleet?.ask?.type;
		return wait(`Waiting for ${others} ${ASK_WAITING[what ?? ''] ?? ''}`.trim());
	}

	readonly steps = $derived.by(() => (this.#ctx ? stepsOf(this.#ctx) : []));
	/** What the table needs now, whatever is being told. */
	readonly #prompt = $derived.by((): Status => {
		const { watch, pub } = this.#get();
		const laying = (pub?.phase ?? 'laying') === 'laying';
		const shared = watch.activityStatus(!!pub, {
			shuffling: laying ? 'Shuffling the development cards' : 'Shuffling a hand',
			revealing: laying ? 'Dealing' : 'Showing cards',
			drawing: laying ? 'Laying out the island' : 'Rolling'
		});
		if (shared || !this.#ctx) return shared ?? work('Setting up the table');
		return statusOf(this.#ctx);
	});
	readonly status = $derived.by((): Status => {
		const { director, telling } = this.#get();
		if (telling && director.step) return wait(director.step.title);
		return director.note && this.#prompt.tone !== 'turn' ? wait(director.note) : this.#prompt;
	});
	readonly hint = $derived.by(() => {
		const { director, telling } = this.#get();
		if (telling && director.step) return director.step.sub ?? '';
		if (director.note) return this.#prompt.tone === 'turn' ? director.note : '';
		return this.#ctx ? hintOf(this.#ctx) : '';
	});
}
