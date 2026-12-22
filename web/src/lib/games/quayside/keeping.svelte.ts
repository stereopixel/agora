/**
 * Choosing deeds (a sealed choice): the deeds to keep, planned before the choice is sent.
 * Create it while the table starts (it owns an `$effect`).
 */
import { Staged } from '../staged.svelte.js';
import type { QsView, Send } from './view.js';

export class Keeping {
	readonly #view: () => QsView;
	readonly #send: Send;
	readonly staged: Staged<number>;

	constructor(view: () => QsView, send: Send) {
		this.#view = view;
		this.#send = send;
		this.staged = new Staged<number>(() => this.#view().pub?.keep ?? 0);
		$effect(() => {
			if (!this.can) this.staged.clear();
		});
	}

	/** You still have deeds to choose. */
	readonly can = $derived.by(() => this.#view().legal.some((a) => a.type === 'keep'));
	/** The deeds dealt to you. */
	readonly dealt = $derived.by(() => this.#view().priv?.deeds ?? []);
	/** Their lots on the board. */
	readonly lots = $derived(this.dealt.flatMap((d) => (d.lot !== null ? [d.lot] : [])));
	/** The lots of the deeds you mean to keep. */
	readonly keptLots = $derived(
		this.dealt.filter((d) => this.staged.has(d.card) && d.lot !== null).map((d) => d.lot as number)
	);

	toggle(card: number) {
		this.staged.toggle(card);
	}
	/** A dealt deed's lot was tapped on the board. */
	tapLot(lot: number) {
		const d = this.dealt.find((x) => x.lot === lot);
		if (d) this.toggle(d.card);
	}
	send() {
		const pub = this.#view().pub;
		if (pub && this.staged.size === pub.keep)
			void this.#send({ type: 'keep', deeds: [...this.staged.items] });
	}
}
