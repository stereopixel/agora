/**
 * Building (a sealed choice, R6.1): shops are planned here, undone freely, and sent as one action
 * on Done. Nobody sees a plan until everyone has sent theirs; a sent plan stays on the board (and
 * its tiles in your hand, dimmed) until the shops are revealed. Create it while the table starts.
 */
import { Staged } from '../staged.svelte.js';
import { tileCounts } from './tiles.js';
import type { QsView, Send } from './view.js';

export class Building {
	readonly #view: () => QsView;
	readonly #send: Send;
	readonly plan = new Staged<{ lot: number; trade: number }>(Infinity, (a, b) => a.lot === b.lot);
	/** A tile picked first: the next lot tapped gets it. */
	tradePick = $state<number | null>(null);
	/** A lot picked first: the next tile picked goes there. */
	lotPick = $state<number | null>(null);

	constructor(view: () => QsView, send: Send) {
		this.#view = view;
		this.#send = send;
		$effect(() => {
			if (!this.can) {
				this.tradePick = null;
				this.lotPick = null;
			}
		});
		$effect(() => {
			if (this.#view().pub?.phase !== 'building') this.plan.clear();
		});
	}

	readonly can = $derived.by(() => {
		const v = this.#view();
		return v.pub?.phase === 'building' && v.legal.some((a) => a.type === 'build');
	});
	/** Your lots with no shop. */
	readonly empty = $derived.by(() => {
		const { pub, me } = this.#view();
		return (pub?.lots ?? []).flatMap((l, i) => (l.owner === me && l.shop === null ? [i] : []));
	});
	/** Planned shops by lot. */
	readonly planned = $derived(new Map(this.plan.items.map((p) => [p.lot, p.trade])));
	/** Your tiles, all of them all the time: a planned one stays in hand (`tiles.ts`). */
	readonly tiles = $derived.by(() => {
		const { pub, me } = this.#view();
		return tileCounts(pub?.tiles[me] ?? [], this.plan.items);
	});
	readonly picking = $derived(this.tradePick !== null || this.lotPick !== null);

	/** Tiles of `trade` in hand that the plan hasn't used yet. */
	spare(trade: number) {
		const { pub, me } = this.#view();
		const held = (pub?.tiles[me] ?? []).filter((t) => t.trade === trade).length;
		return held - this.plan.items.filter((p) => p.trade === trade).length;
	}
	#stage(lot: number, trade: number) {
		this.tradePick = this.spare(trade) > 1 ? trade : null;
		this.lotPick = null;
		if (this.spare(trade) > 0) this.plan.add({ lot, trade });
	}
	pickTrade(trade: number) {
		if (!this.can || this.#view().busy || this.spare(trade) < 1) return;
		if (this.lotPick !== null) return this.#stage(this.lotPick, trade);
		this.tradePick = this.tradePick === trade ? null : trade;
	}
	/** One of your empty lots was tapped on the board. */
	tapLot(lot: number) {
		if (this.planned.has(lot)) {
			this.plan.remove({ lot, trade: 0 });
			this.lotPick = null;
		} else if (this.tradePick !== null) this.#stage(lot, this.tradePick);
		else this.lotPick = this.lotPick === lot ? null : lot;
	}
	/** Lots a picked tile could go on. */
	readonly targets = $derived(
		this.can && this.tradePick !== null ? this.empty.filter((l) => !this.planned.has(l)) : []
	);
	undo() {
		if (this.picking) {
			this.tradePick = null;
			this.lotPick = null;
		} else this.plan.undo();
	}
	send() {
		const { pub, me } = this.#view();
		if (!pub) return;
		const used = new Set<number>();
		const shops = this.plan.items.flatMap(({ lot, trade }) => {
			const t = pub.tiles[me]?.find((x) => x.trade === trade && !used.has(x.card));
			if (!t) return [];
			used.add(t.card);
			return [{ lot, tile: t.card }];
		});
		this.tradePick = null;
		this.lotPick = null;
		void this.#send({ type: 'build', shops });
	}
}
