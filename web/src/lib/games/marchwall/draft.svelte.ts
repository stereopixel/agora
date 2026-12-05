/**
 * Your move while it is still yours to change: the space and turn you are trying the drawn tile
 * on, or the spot you mean to send a follower to. It sends nothing; `take` gives the action the
 * bar's button sends.
 */
import { untrack } from 'svelte';
import { samePiece, type Action, type Piece, type PublicView } from '#lib/engine/marchwall.js';
import type { BarInput } from './bar.js';
import {
	cellKey,
	closingsAt,
	closingVerdict,
	deployChoices,
	fitRot,
	myMove,
	nextRot,
	placeOptions
} from './table.logic.js';

export interface DraftSource {
	pub: () => PublicView | null;
	legal: () => Action[];
	me: () => number;
	who: (seat: number) => string;
}

export function useDraft(o: DraftSource) {
	let tried = $state.raw<{ x: number; y: number; rot: number } | null>(null);
	let picked = $state.raw<Piece | null>(null);
	/** How you last turned the tile, kept from space to space. */
	let turned = $state(0);

	const move = $derived(myMove(o.legal()));
	const options = $derived(placeOptions(o.legal()));
	const space = $derived(
		move === 'place' && tried && options.get(cellKey(tried.x, tried.y))?.includes(tried.rot)
			? tried
			: null
	);
	const spaces = $derived.by(() => {
		const pub = o.pub();
		if (!pub || move !== 'place') return [];
		return [...options.keys()].map((k) => {
			const [x, y] = k.split(',').map(Number);
			return { x, y, closes: pub.previews.some((p) => p.x === x && p.y === y) };
		});
	});
	const choices = $derived.by(() => {
		const pub = o.pub();
		return pub && move === 'deploy' ? deployChoices(pub, o.legal()) : [];
	});
	const choice = $derived(
		(picked !== null && choices.find((c) => samePiece(c.piece, picked!))) || null
	);
	const verdict = $derived.by(() => {
		const pub = o.pub();
		return pub && space
			? closingVerdict(closingsAt(pub, space.x, space.y, space.rot), o.me(), o.who)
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
		});
	});

	const set = (x: number, y: number, rot: number) => {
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
		cancel() {
			tried = null;
			picked = null;
		},
		take(): Action | null {
			const pub = o.pub();
			if (space) return { kind: 'place', ...space };
			if (!pub || pub.placed === null || !choice?.open) return null;
			const { x, y } = pub.board[pub.placed];
			return { kind: 'deploy', x, y, piece: choice.piece };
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
