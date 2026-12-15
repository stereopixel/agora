/**
 * Your turn while it is still yours to change: the space and turn you are trying the drawn tile
 * on, then the spot you mean to send a follower to. Both stay on your screen; nothing is sent
 * until `confirm` hands back the one action that plays the whole turn, so either step can be
 * taken back before then.
 */
import { untrack } from 'svelte';
import {
	samePiece,
	type Action,
	type Piece,
	type Preview,
	type PublicView
} from '#lib/engine/marchwall.js';
import type { BarInput } from './bar.js';
import {
	cellKey,
	closingsAt,
	closingVerdict,
	fitRot,
	myMove,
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

export function useDraft(o: DraftSource) {
	let tried = $state.raw<{ x: number; y: number; rot: number } | null>(null);
	let picked = $state.raw<Piece | null>(null);
	/** Past the tile, choosing a follower for it. */
	let sending = $state(false);
	/** How you last turned the tile, kept from space to space. */
	let turned = $state(0);

	const turnOpen = $derived(myMove(o.legal()));
	const options = $derived(placeOptions(o.legal()));
	const space = $derived(
		turnOpen && tried && options.get(cellKey(tried.x, tried.y))?.includes(tried.rot) ? tried : null
	);
	const move = $derived<'place' | 'deploy' | null>(
		!turnOpen ? null : sending && space ? 'deploy' : 'place'
	);
	const spaces = $derived.by(() => {
		const pub = o.pub();
		if (!pub || move !== 'place') return [];
		return [...options.keys()].map((k) => {
			const [x, y] = k.split(',').map(Number);
			return {
				x,
				y,
				closes: o.previews().some((p) => p.x === x && p.y === y && p.closes.length > 0)
			};
		});
	});
	const choices = $derived.by(() => {
		return space && move === 'deploy' ? spotChoices(o.previews(), space) : [];
	});
	/** Whether the drafted tile offers a follower spot; if not the turn is sent without a step. */
	const spotsOpen = $derived.by(() => {
		return !!space && spotChoices(o.previews(), space).some((c) => c.open);
	});
	const choice = $derived(
		(picked !== null && choices.find((c) => samePiece(c.piece, picked!))) || null
	);
	const verdict = $derived.by(() => {
		return space
			? closingVerdict(closingsAt(o.previews(), space.x, space.y, space.rot), o.me(), o.who)
			: null;
	});

	// A new tile, turn or step starts a clean draft.
	const step = $derived.by(() => {
		const p = o.pub();
		return p ? `${p.board.length}:${p.phase}:${p.drawn}:${p.turn}` : '';
	});
	$effect(() => {
		void step;
		untrack(() => {
			tried = null;
			picked = null;
			sending = false;
		});
	});

	const set = (x: number, y: number, rot: number) => {
		picked = null;
		tried = { x, y, rot };
		turned = rot;
	};

	function turn() {
		if (!space) turned = (turned + 1) % 4;
		else set(space.x, space.y, nextRot(options.get(cellKey(space.x, space.y))!, space.rot));
	}

	return {
		get move() {
			return move;
		},
		get spaces() {
			return spaces;
		},
		get space() {
			return space;
		},
		get turned() {
			return turned;
		},
		/** Whether `confirm` sends the turn now (the tile has no follower spot to choose). */
		get sends() {
			return move === 'place' && !spotsOpen;
		},
		/** The drafted tile, as it would lie, while you choose its follower. */
		get ghost() {
			const pub = o.pub();
			return move === 'deploy' && space && pub?.drawn != null
				? { x: space.x, y: space.y, rot: space.rot, tile: pub.drawn }
				: null;
		},
		get choices() {
			return choices;
		},
		get choice() {
			return choice;
		},
		get verdict() {
			return verdict;
		},
		/** A tap on a space: lay the tile there, or turn it if it already lies there. */
		tapSpace(x: number, y: number) {
			const rots = options.get(cellKey(x, y));
			if (!rots) return;
			if (space?.x === x && space.y === y) turn();
			else set(x, y, fitRot(rots, turned));
		},
		turn,
		tapSpot(piece: Piece) {
			picked = piece;
		},
		/** One step back: the follower, then the tile's place on the board. */
		back() {
			if (picked) picked = null;
			else if (sending) sending = false;
			else tried = null;
		},
		/** The bar's confirm: on to the follower, or the action that plays the whole turn. */
		confirm(deploy: Piece | null = null): Action | null {
			if (!space) return null;
			if (move === 'place' && spotsOpen) {
				sending = true;
				return null;
			}
			if (deploy && !choices.some((c) => c.open && samePiece(c.piece, deploy))) return null;
			return { kind: 'play', ...space, deploy };
		},
		words: (pub: PublicView): BarInput => ({
			pub,
			move,
			drafted: !!space,
			verdict,
			choice,
			choices,
			me: o.me(),
			who: o.who
		})
	};
}
