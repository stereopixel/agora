/**
 * Your turn while it is still yours to change: the drawn tile laid on a space, turned as you like,
 * and the follower that goes with it. All of it stays on your screen; nothing is sent until
 * `action` is played, so any part can be changed until then.
 */
import { untrack } from 'svelte';
import {
	samePiece,
	type Action,
	type Piece,
	type Preview,
	type PublicView
} from '#lib/engine/marchwall.js';
import {
	cellKey,
	closingsAt,
	closingVerdict,
	fitRot,
	nextRot,
	placeOptions,
	spotChoices
} from './table.logic.js';

export interface DraftSource {
	pub: () => PublicView | null;
	/** Every legal placement of the drawn tile and what it would do (the private view's). */
	previews: () => Preview[];
	legal: () => Action[];
	me: () => number;
	who: (seat: number) => string;
}

export class Draft {
	#o: DraftSource;
	#tried = $state.raw<{ x: number; y: number; rot: number } | null>(null);
	#picked = $state.raw<Piece | null>(null);
	/** How you last turned the tile, kept from space to space. */
	turned = $state(0);

	readonly myMove = $derived.by(() => this.#o.legal().length > 0);
	readonly #options = $derived.by(() => placeOptions(this.#o.legal()));
	/** Where the tile lies, or null while it is in hand. */
	readonly space = $derived.by(() => {
		const t = this.#tried;
		return t && this.#options.get(cellKey(t.x, t.y))?.includes(t.rot) ? t : null;
	});
	/** Every space it fits; `closes` where some turn of it would finish a feature. */
	readonly spaces = $derived.by(() => {
		const closing = new Set(
			this.#o
				.previews()
				.filter((p) => p.closes.length)
				.map((p) => cellKey(p.x, p.y))
		);
		return [...this.#options.keys()].map((k) => {
			const [x, y] = k.split(',').map(Number);
			return { x, y, closes: closing.has(k) };
		});
	});
	/** How many ways it fits where it lies. */
	readonly fits = $derived.by(() =>
		this.space ? this.#options.get(cellKey(this.space.x, this.space.y))!.length : 4
	);
	readonly choices = $derived.by(() =>
		this.space ? spotChoices(this.#o.previews(), this.space) : []
	);
	readonly choice = $derived.by(
		() => (this.#picked && this.choices.find((c) => samePiece(c.piece, this.#picked!))) || null
	);
	readonly verdict = $derived.by(() => {
		const s = this.space;
		return s
			? closingVerdict(closingsAt(this.#o.previews(), s.x, s.y, s.rot), this.#o.me(), this.#o.who)
			: null;
	});
	/** The move as drafted: the tile where it lies and the follower picked. */
	readonly action = $derived.by<Action | null>(() =>
		this.space ? { kind: 'play', ...this.space, deploy: this.choice?.piece ?? null } : null
	);

	constructor(o: DraftSource) {
		this.#o = o;
		const turn = $derived.by(() => {
			const p = o.pub();
			return p ? `${p.board.length}:${p.drawn}:${p.turn}` : '';
		});
		$effect(() => {
			void turn;
			untrack(() => {
				this.clear();
				this.turned = 0;
			});
		});
	}

	#set(x: number, y: number, rot: number) {
		this.#picked = null;
		this.#tried = { x, y, rot };
		this.turned = rot;
	}

	/** The turn it would take on a space, as you hold it now. */
	rotAt(x: number, y: number): number | null {
		const rots = this.#options.get(cellKey(x, y));
		return rots ? fitRot(rots, this.turned) : null;
	}

	/** Lay the tile on a space, or turn it if it already lies there. */
	lay(x: number, y: number) {
		const rot = this.rotAt(x, y);
		if (rot === null) return;
		if (this.space?.x === x && this.space.y === y) this.turn();
		else this.#set(x, y, rot);
	}

	turn() {
		const s = this.space;
		if (!s) this.turned = (this.turned + 1) % 4;
		else {
			const rot = nextRot(this.#options.get(cellKey(s.x, s.y))!, s.rot);
			if (rot !== s.rot) this.#set(s.x, s.y, rot);
		}
	}

	/** Pick the follower's spot; the same one again, or null, keeps it home. */
	send(piece: Piece | null) {
		const c = piece && this.choices.find((x) => x.open && samePiece(x.piece, piece));
		this.#picked = c && !(this.#picked && samePiece(this.#picked, c.piece)) ? c.piece : null;
	}

	/** Take the tile back in hand. */
	clear() {
		this.#tried = null;
		this.#picked = null;
	}
}
