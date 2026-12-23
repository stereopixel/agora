/** What the bar says and offers, and what another player's card says. Pure. */
import type { Action, PublicView } from '#lib/engine/driftwake.js';
import { REQS, REQ_NAME } from './data.js';
import { ofType } from './plan.js';
import type { Choice, ChooserState, PromptButton } from './table.types.js';

/** "No X in hand" draws are claimed only when true (D7.10.1): the legal list has the honest ones. */
export function bestReady(legal: Action[], fewer: boolean) {
	return ofType(legal, 'ready')
		.filter((a) => a.fewer === fewer)
		.sort((a, b) => b.claims.length - a.claims.length)[0];
}

/**
 * The bar's standing buttons. Taking a contract, buying and playing cards start from the thing
 * itself; agreeing and launching sit on the proposal.
 */
export function promptButtons(legal: Action[]): PromptButton[] {
	const out: PromptButton[] = [];
	const giveUp = ofType(legal, 'giveUp')[0];
	const alone = ofType(legal, 'goSolo')[0];
	const fewer = bestReady(legal, true);
	const roll = bestReady(legal, false);
	const done = ofType(legal, 'pass').find((a) => a.to === null) ?? ofType(legal, 'done')[0];
	if (giveUp) out.push({ label: 'Give up', action: giveUp, quiet: true });
	if (alone) out.push({ label: 'Go alone', action: alone, quiet: true });
	if (fewer) out.push({ label: 'Roll one fewer', action: fewer, quiet: !!roll });
	if (roll) out.push({ label: 'Roll the dice', action: roll });
	if (done) out.push({ label: 'Done', action: done });
	return out;
}

/** Who a Mission Leader who is done may hand the floor to (D14.3). */
export function handOn(legal: Action[], name: (seat: number) => string): ChooserState | null {
	const to = ofType(legal, 'pass').filter((a) => a.to !== null);
	if (!to.length) return null;
	return {
		title: 'You are done. Who plays next?',
		choices: to.map((a): Choice => ({ label: name(a.to!), action: a as Action }))
	};
}

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** What the contract still needs: "2 Damage and 1 Shield". */
export function stillNeeds(pub: PublicView): string {
	const left = pub.run?.left ?? [];
	const parts = REQS.flatMap((r, i) => (left[i] > 0 ? [`${left[i]} ${REQ_NAME[r]}`] : []));
	if (parts.length < 2) return parts[0] ?? '';
	return `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`;
}

/** Your move, in a few words. */
export function headline(pub: PublicView, me: number): string {
	switch (pub.phase) {
		case 'planning':
			return 'Pick a contract';
		case 'stayAtBase':
			return 'Swap one contract for free?';
		case 'negotiate':
			return pub.missionLeader === me ? 'Share out the pay' : 'Join in?';
		case 'execute': {
			if (pub.run?.stage === 'ready') return 'Roll the hazard dice';
			const n = pub.run?.work.find((w) => w.seat === me)?.actions ?? 0;
			return n ? `${plural(n, 'Action')} left` : 'No Actions left';
		}
		case 'buying':
			return `${plural(pub.players[me].credits, 'Credit')} to spend`;
		case 'objectives':
			return 'You met no objective this turn';
	}
	return 'Your move';
}

export function hint(c: {
	pub: PublicView;
	me: number;
	myMove: boolean;
	legal: Action[];
	name: (seat: number) => string;
}): string {
	const { pub, me, legal, name } = c;
	const run = pub.run;
	if (!c.myMove) {
		if (pub.phase === 'negotiate') return 'Terms are being talked over.';
		if (pub.phase === 'execute' && run?.stage === 'play' && stillNeeds(pub))
			return `Still needed: ${stillNeeds(pub)}.`;
		return '';
	}
	switch (pub.phase) {
		case 'planning':
			return 'Tap one to see what you can do with it.';
		case 'stayAtBase':
			return 'Tap a contract to swap it, or go on to the Armory.';
		case 'negotiate': {
			const waiting = pub.proposals.some((p) =>
				legal.some((a) => a.type === 'accept' && a.id === p.id)
			);
			if (waiting) return 'Agree to the terms on the table, or propose your own.';
			if (ofType(legal, 'launch').length) return 'Everyone agreed: launch it.';
			return pub.missionLeader === me
				? 'Give each ally a share. Everyone named must agree.'
				: `Ask for a share, and ${name(pub.missionLeader)} may agree.`;
		}
		case 'execute': {
			if (run?.stage === 'ready') return 'Each hazard you do not block costs 1 Prestige.';
			const needs = stillNeeds(pub);
			const todo = needs ? `Still needed: ${needs}.` : 'Everything it needs is done.';
			const canPlay = ofType(legal, 'play').length > 0;
			return canPlay ? `Tap a card to play it. ${todo}` : todo;
		}
		case 'buying':
			return ofType(legal, 'buyShipPart').length || ofType(legal, 'buyCrew').length
				? 'Tap a ship part or crew card you can afford.'
				: 'Nothing here you can afford.';
	}
	return '';
}

/** What a player is doing, for their card. */
export function seatStatus(pub: PublicView, s: number, waiting: readonly number[]): string | null {
	if (pub.phase === 'over') return null;
	const run = pub.run;
	if (pub.phase === 'execute' && run?.stage === 'play' && run.floor === s) return 'Playing now';
	if (waiting.length > 1 && waiting.includes(s)) return 'Deciding';
	return pub.missionLeader === s ? 'Mission Leader' : null;
}
