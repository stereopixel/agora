import { prefersReducedMotion } from 'svelte/motion';
import type { TableProps } from './registry.js';
import { TableWatch } from './watch.svelte.js';
import { artOf, themeOf } from '#lib/skins/art.js';
import type { TableTheme } from '#lib/design/themes.js';

/**
 * A game table's view of its props: the {@link TableWatch} every table keeps, plus the
 * snapshot's parts typed for the game (`Pub`, `Priv`, its actions `A`), the motion scale and
 * each seat's skin. A table creates one while it initialises: `new GameTable(() => props)`.
 */
export class GameTable<Pub, Priv, A> extends TableWatch {
	readonly #props: () => TableProps<A>;

	constructor(props: () => TableProps<A>) {
		super(
			() => props().rs,
			(s) => props().voteStall(s),
			() => props().voteKick
		);
		this.#props = props;
	}

	get pub(): Pub | null {
		return (this.snap?.public ?? null) as Pub | null;
	}
	get priv(): Priv | null {
		return (this.snap?.private ?? null) as Priv | null;
	}
	/** The moves this seat may make now. */
	get legal(): A[] {
		return (this.snap?.legal ?? []) as A[];
	}
	/** 0 under `prefers-reduced-motion`, else 1: multiply durations by it. */
	get motion(): number {
		return prefersReducedMotion.current ? 0 : 1;
	}
	/** The painted art set the room skins this browser shows name (`skins/art.ts`). */
	get art(): string {
		return artOf(this.#props().skins?.seen);
	}
	/** The table theme they name, if any: give it to `GameShell`'s `theme`. */
	get theme(): TableTheme | undefined {
		return themeOf(this.#props().skins?.seen);
	}
	/** Seat n's own skin (card backs, pieces) as an inline style. */
	seatSkin = (seat: number) => this.#props().skins?.seats[seat] ?? '';
	/** Sends a move, toasting a rule error. */
	play = (action: A) => this.send((a: A) => this.#props().act(a), action);
}
