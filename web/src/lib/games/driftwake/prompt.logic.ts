/** What your prompt says and offers, and what another seat's badge says. Pure. */
import type { Action, Proposal, PublicView } from '#lib/engine/driftwake.js';
import type { PromptStep } from '#lib/design/Prompt.svelte';
import { ofType, shareText } from './plan.js';
import type { Choice, ChooserState, PromptButton, TapMode } from './table.types.js';

/** "No X in hand" draws are claimed only when true (D7.10.1): the legal list has the honest ones. */
export function bestReady(legal: Action[], fewer: boolean) {
	return ofType(legal, 'ready')
		.filter((a) => a.fewer === fewer)
		.sort((a, b) => b.claims.length - a.claims.length)[0];
}

/** The prompt's buttons: the main move first, the quiet ones after it. */
export function promptButtons(legal: Action[], me: number, terms?: Terms): PromptButton[] {
	const out: PromptButton[] = [];
	const tag = termsTags(legal, me, terms);
	for (const a of legal) {
		switch (a.type) {
			case 'launch':
				// The Mission Leader's order (D14.3): yours first here, the others behind "Who goes first".
				if (a.order[0] === me) out.push({ label: `Launch${tag(a.id)}`, action: a });
				break;
			case 'goSolo':
				out.push({ label: 'Go alone', action: a, quiet: true });
				break;
			case 'giveUp':
				out.push({ label: 'Give up', action: a, quiet: true });
				break;
			case 'accept':
				out.push({ label: `Agree${tag(a.id)}`, action: a });
				break;
			case 'decline':
				out.push({ label: `Decline${tag(a.id)}`, action: a, quiet: true });
				break;
			case 'ready':
				if (
					!a.fewer &&
					!out.some((o) => o.action.type === 'ready' && !('fewer' in o.action && o.action.fewer))
				)
					out.push({ label: 'Roll the dice', action: bestReady(legal, false) ?? a });
				else if (
					a.fewer &&
					!out.some((o) => o.action.type === 'ready' && 'fewer' in o.action && o.action.fewer)
				)
					out.push({ label: 'Roll one fewer', action: bestReady(legal, true) ?? a, quiet: true });
				break;
			case 'pass':
				if (a.to === null) out.push({ label: 'Done', action: a });
				break;
			case 'done':
				out.push({ label: 'Done', action: a });
				break;
		}
	}
	return [...out.filter((b) => !b.quiet), ...out.filter((b) => b.quiet)];
}

/** The proposals on the table, to tell their buttons apart. */
export interface Terms {
	proposals: Proposal[];
	name: (seat: number) => string;
}

/**
 * What to add to "Agree", "Decline" or "Launch" when they could mean several proposals: whose
 * terms, and what you'd get by them. Nothing when there is only one to speak of.
 */
function termsTags(legal: Action[], me: number, terms?: Terms): (id: number) => string {
	const ids = new Set(
		legal.flatMap((a) =>
			a.type === 'accept' || a.type === 'decline' || a.type === 'launch' ? [a.id] : []
		)
	);
	if (!terms || ids.size < 2) return () => '';
	const tags = new Map<number, string>();
	for (const id of ids) {
		const p = terms.proposals.find((x) => x.id === id);
		if (!p) continue;
		const mine = p.shares.find((s) => s.seat === me);
		const whose = p.from === me ? 'yours' : terms.name(p.from);
		let tag = ` · ${whose}${mine ? `: ${shareText(mine)}` : ''}`;
		for (let n = 2; [...tags.values()].includes(tag); n++)
			tag = `${tag.replace(/ #\d+$/, '')} #${n}`;
		tags.set(id, tag);
	}
	return (id) => tags.get(id) ?? '';
}

/** Moves with one variant per seat, offered behind one quiet button. */
export function seatVariants(
	legal: Action[],
	me: number,
	name: (seat: number) => string,
	terms?: Terms
): (ChooserState & { label: string }) | null {
	const tag = termsTags(legal, me, terms);
	const handOn = ofType(legal, 'pass').filter((a) => a.to !== null);
	const launches = ofType(legal, 'launch').filter((a) => a.order[0] !== me);
	if (handOn.length)
		return {
			label: 'Hand the floor…',
			title: 'Hand the floor to',
			choices: handOn.map((a): Choice => ({ label: name(a.to!), action: a as Action }))
		};
	if (launches.length)
		return {
			label: 'Who goes first…',
			title: 'Launch with first on the floor',
			choices: launches.map((a): Choice => ({
				label: `${name(a.order[0])}${tag(a.id)}`,
				action: a as Action
			}))
		};
	return null;
}

export function promptHint(c: {
	pub: PublicView;
	me: number;
	busy: boolean;
	draft: boolean;
	composing?: boolean;
	/** Tapping the same thing again sends the move in hand. */
	retap?: boolean;
	asked: ChooserState | null;
	myMove: boolean;
	mode: TapMode | null;
	name: (seat: number) => string;
}): string {
	const { pub, me, name, mode } = c;
	const run = pub.run;
	const phase = pub.phase;
	if (c.busy) return '';
	if (c.draft)
		return c.retap ? 'Tap it again, or confirm. Undo takes it back.' : 'Confirm, or undo.';
	if (c.composing) return 'Name who comes along and what they get, then propose.';
	if (c.asked) return c.asked.choices.length > 1 ? 'Pick one.' : '';
	if (!c.myMove) {
		if (phase === 'negotiate')
			return 'Anyone may propose terms while the Mission Leader negotiates.';
		if (run && run.stage === 'play' && phase === 'execute')
			return run.floor === me ? 'You have the floor.' : `${name(run.floor)} has the floor.`;
		return '';
	}
	switch (phase) {
		case 'planning':
			if (mode === 'solo') return 'Tap a contract on the Dispatch to take it alone.';
			if (mode === 'negotiate') return 'Tap a contract on the Dispatch to negotiate terms.';
			if (mode === 'swap') return 'Tap a contract on the Dispatch to swap it for 1 Credit.';
			return 'Tap a contract to take it alone or negotiate, or stay at base.';
		case 'stayAtBase':
			return 'You may replace one contract for free. Done goes on to Buying.';
		case 'negotiate':
			return pub.missionLeader === me
				? pub.proposals?.length
					? 'Launch terms everyone agreed to, go alone, or give up.'
					: 'Propose terms with an ally, go alone, or give up.'
				: 'Agree, or propose your own.';
		case 'execute':
			if (run?.stage === 'ready')
				return 'Before the roll: claims for your ship parts are made now.';
			{
				const n = run?.work.find((w) => w.seat === me)?.actions ?? 0;
				return n > 0
					? `${n} ${n === 1 ? 'Action' : 'Actions'} left. Tap a card to play it; Done hands the floor on.`
					: '0 Actions left. Free plays and ship parts still work; Done hands the floor on.';
			}
		case 'rewards':
			return pub.bonus?.[1] !== null || pub.bonus?.[2]
				? 'Keep it, or put it under its deck.'
				: 'A bonus card from the ship part or crew deck.';
		case 'buying': {
			if (mode === 'swapArmory') return 'Tap a ship part or crew card to swap it out.';
			if (mode === 'clear') return 'Tap an ally ship part in the Armory to clear it for free.';
			const credits = pub.players?.[me]?.credits;
			if (credits === 0) return 'No Credits left. Tap Done to end your turn.';
			if (credits !== undefined)
				return `${credits} ${credits === 1 ? 'Credit' : 'Credits'} to spend. Tap a ship part or crew card to buy, or Done.`;
			return 'Tap a ship part or crew card in the Armory to buy it.';
		}
	}
	return '';
}

export function promptSteps(pub: PublicView): PromptStep[] {
	if (pub.phase === 'over') return [];
	const phase = pub.phase;
	const order = ['planning', 'negotiate', 'execute', 'buying', 'objectives'];
	const at = Math.max(
		0,
		order.indexOf(
			phase === 'stayAtBase'
				? 'planning'
				: phase === 'rewards' || phase === 'refit'
					? 'execute'
					: phase
		)
	);
	return [
		{ label: 'Plan' },
		{ label: 'Terms' },
		{ label: 'Fly' },
		{ label: 'Buy' },
		{ label: 'Claim' }
	].map((s, i) => ({ ...s, now: i === at, done: i < at }));
}

/** The headline of your own turn. */
export function myTurnText(pub: PublicView, missionLeader: boolean): string {
	switch (pub.phase) {
		case 'planning':
			return 'Pick a contract';
		case 'stayAtBase':
			return 'Replace a contract?';
		case 'negotiate':
			return missionLeader ? 'Agree terms' : 'Terms for you';
		case 'execute':
			return pub.run?.stage === 'ready' ? 'Ready to roll' : 'Your floor';
		case 'rewards':
			return 'Bonus card';
		case 'buying':
			return 'Buy and swap';
	}
	return 'Your move';
}

export function oppStatus(pub: PublicView, s: number, waiting: readonly number[]): string | null {
	const run = pub.run;
	if (pub.phase === 'execute' && run?.stage === 'play' && run.floor === s) return 'has the floor';
	if (waiting.length > 1 && waiting.includes(s)) return 'Deciding';
	if (pub.missionLeader === s && pub.phase !== 'over') return 'Mission Leader';
	return null;
}
