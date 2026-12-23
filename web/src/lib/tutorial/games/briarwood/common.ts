/**
 * Shared helpers for Briarwood's per-faction scripted tutorials:
 * deterministic deck/quest/ruin shuffle builders, shared `BriarwoodDraft` type, and action matchers.
 */
import type { Action, Column, EdictAdd, PrivateView, PublicView } from '#lib/engine/briarwood.js';
import { RULES } from '#lib/games/briarwood/data.js';
import type { StepContext, TutorialStep } from '../../types.js';

export interface BriarwoodDraft {
	mode: string | null;
	draft: Action | null;
	from: number | null;
	mill: number | null;
	picks: number[];
	edictCard: { card: number; face: number | null } | null;
	edictPlan: EdictAdd[];
	itemPicks: number[];
	reading: { card: number; face: number | null } | null;
	choosing: boolean;
}

export type BWStep = TutorialStep<PublicView, PrivateView, Action, BriarwoodDraft>;
export type BWCtx = StepContext<PublicView, PrivateView, BriarwoodDraft>;

/**
 * Builds a complete, valid shared-deck shuffle with `front` placed at the top of the deck
 * (drawn first by `Zones::deal`, which pops from the front / index 0).
 */
export function buildSharedDeck(seats: number, front: number[]): number[] {
	const remaining: number[] = [];
	for (const c of RULES.cards) {
		if (seats <= 2 && c.kind.type === 'dominance') continue;
		for (let i = 0; i < c.copies; i++) remaining.push(c.id);
	}
	const out: number[] = [];
	for (const id of front) {
		const idx = remaining.indexOf(id);
		if (idx < 0)
			throw new Error(`buildSharedDeck: card face ${id} not available in remaining deck`);
		remaining.splice(idx, 1);
		out.push(id);
	}
	return [...out, ...remaining];
}

/** Builds a valid 15-card quest shuffle with `front` dealt first into `QuestsOpen`. */
export function buildQuestDeck(front: number[] = []): number[] {
	const remaining = RULES.quests.map((q) => q.id);
	const out: number[] = [];
	for (const id of front) {
		const idx = remaining.indexOf(id);
		if (idx < 0) throw new Error(`buildQuestDeck: quest face ${id} not found`);
		remaining.splice(idx, 1);
		out.push(id);
	}
	return [...out, ...remaining];
}

/** Standard 4 ruin items (96=Bag, 97=Boots, 98=Hammer, 99=Sword). */
export function buildRuinDeck(front: number[] = []): number[] {
	const remaining = [96, 97, 98, 99];
	const out: number[] = [];
	for (const id of front) {
		const idx = remaining.indexOf(id);
		if (idx < 0) throw new Error(`buildRuinDeck: ruin item ${id} not found`);
		remaining.splice(idx, 1);
		out.push(id);
	}
	return [...out, ...remaining];
}

/** Helper to find the first CardRef in the human's hand matching a given face ID. */
export function handCard(ctx: BWCtx, face: number): string | null {
	const c = ctx.priv?.hand.find((x) => x.face === face);
	return c ? `card:${c.card}` : null;
}

/** Dynamic target helper for two-stage `choose -> confirm` actions (pick, character, lord, etc.). */
export function confirmOr(
	fallback: string | ((ctx: BWCtx) => string | null),
	isDraftReady: (d: BriarwoodDraft | null) => boolean
): (ctx: BWCtx) => string | null {
	return (ctx) => {
		if (isDraftReady(ctx.draft)) return 'prompt-confirm';
		return typeof fallback === 'function' ? fallback(ctx) : fallback;
	};
}

/** A quest: its action, the quest itself, then Confirm. */
export function questTarget(quest: number): (ctx: BWCtx) => string | null {
	return ({ draft: d }) => {
		if (d?.draft?.type === 'quest') return 'prompt-confirm';
		return d?.mode === 'quest' ? `quest:${quest}` : 'act:quest';
	};
}

/** Aid: its action, the card given, who gets it and the item used when the bar chose others, Confirm. */
export function aidTarget(
	face: number,
	aid: { target: number; item: number }
): (ctx: BWCtx) => string | null {
	return (ctx) => {
		const { draft: d } = ctx;
		if (d?.draft?.type === 'aid') {
			if (d.draft.target !== aid.target) return `aid-target:${aid.target}`;
			return d.draft.item === aid.item ? 'prompt-confirm' : `aid-item:${aid.item}`;
		}
		return d?.mode === 'aid' ? handCard(ctx, face) : 'act:aid';
	};
}

/** Crafting a card: the card, then the button under the opened card, then Confirm if it asks how. */
export function craftTarget(face: number): (ctx: BWCtx) => string | null {
	return (ctx) => {
		const { draft: d } = ctx;
		if (d?.draft?.type === 'craft' && d.draft.face === face) return 'prompt-confirm';
		return d?.reading?.face === face ? 'play-card' : handCard(ctx, face);
	};
}

/**
 * Where a move of exactly `count` warriors is made: the glade they leave, the glade they enter, how
 * many go (the bar offers all of them first), then Confirm.
 */
export function moveTarget(from: number, to: number, count: number): (ctx: BWCtx) => string | null {
	return ({ draft: d }) => {
		if (d?.draft?.type === 'edictMove') {
			const n = d.draft.step.count;
			return n === count ? 'prompt-confirm' : n > count ? 'count-less' : 'count-more';
		}
		return `glade:${d?.from === from ? to : from}`;
	};
}

export type EdictCol = Column;
