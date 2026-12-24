/**
 * Where a seat's score tag sits: beside the figure it is about, on the first place that covers
 * nothing written on the player's card. Pure; `MotionLayer` measures the card.
 */
import type { Box } from './box.js';

export interface Size {
	w: number;
	h: number;
}

export interface Written extends Box {
	dear?: boolean;
}

const GAP = 6;
/** How much worse it is to cover a name or a score than a small figure. */
const DEAR = 8;
/** And to hang off the card, for each part of the tag outside it. */
const OFF = 0.5;

const overlap = (a: Box, b: Box) =>
	Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) *
	Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

/**
 * @param figure what the tag is about (the score)
 * @param card the player's card
 * @param written everything readable on the card, the figure too; what must stay readable even when
 *   a small card has no room (its name and score, the cards round it) is `dear`
 * @param screen the window: a tag never leaves it
 * @param last where the seat's tag was, from the figure: it stays there while that is clear
 */
export function placeTag(
	figure: Box,
	card: Box,
	written: Written[],
	tag: Size,
	screen: Size,
	last?: { dx: number; dy: number }
): Box {
	const mid = figure.y + figure.h / 2 - tag.h / 2;
	const end = card.x + card.w - tag.w - GAP;
	const under = card.y + card.h - tag.h / 4;
	const over = card.y - (tag.h * 3) / 4;
	const spots: [number, number][] = [
		[figure.x + figure.w + GAP, mid],
		[figure.x - tag.w - GAP, mid],
		[figure.x + figure.w - tag.w, figure.y + figure.h + 2],
		[end, card.y + GAP / 2],
		[end, mid],
		[end, card.y + card.h - tag.h - GAP],
		// nothing is free on the card: it hangs off its edge, near the figure
		[Math.min(end, Math.max(card.x + GAP, figure.x + figure.w - tag.w)), under],
		[end, under],
		[end, over],
		[card.x + GAP, card.y + card.h - tag.h - GAP],
		[card.x + (card.w - tag.w) / 2, card.y + card.h - tag.h + GAP]
	];
	const first: [number, number][] = last ? [[figure.x + last.dx, figure.y + last.dy]] : [];
	let best: Box | null = null;
	let least = Infinity;
	for (const [i, [x, y]] of [...first, ...spots].entries()) {
		const at = {
			x: Math.max(2, Math.min(screen.w - tag.w - 2, x)),
			y: Math.max(2, Math.min(screen.h - tag.h - 2, y)),
			...tag
		};
		// better on its own card than off its edge, where it may lie on something else
		const out = tag.w * tag.h - overlap(at, card);
		const cost =
			written.reduce((sum, b) => sum + overlap(at, b) * (b.dear ? DEAR : 1), 0) + out * OFF;
		if (cost < 1) return at;
		if (cost < least) {
			least = cost;
			best = at;
		}
	}
	return best!;
}
