/**
 * What the prompt bar says at a Quayside table (`status`, the headline) and how to do it (`hint`),
 * from one plain snapshot of the table, so both read the same moment.
 */
import { TRADES, marksShort, type Phase, type PublicView } from '#lib/engine/quayside.js';
import { turn, wait, work, type Status } from '../watch.svelte.js';

export interface Moment {
	pub: PublicView | null;
	me: number;
	busy: boolean;
	/** The step of what just happened that is playing (`Director`): the bar says it. */
	story: { title: string; sub?: string } | null;
	/** What just happened, in a line, when nothing moves (reduced motion). */
	note: string | null;
	/** The runtime's own status (shuffling, dealing), if it is at work. */
	shared: Status | null;
	name: (seat: number) => string;
	/** Who the table waits on, by name. */
	waiting: string[];
	canKeep: boolean;
	composing: boolean;
	/** Who the offer being made goes to (null: anyone). */
	offerTo?: string | null;
	/** The prompt's line while someone would take one of your offers. */
	pickLine: string;
	offersToMe: number;
	canBuild: boolean;
	tradePick: number | null;
	lotPick: number | null;
	planned: number;
}

const phaseOf = (m: Moment): Phase => m.pub?.phase ?? 'dealing';

export function statusOf(m: Moment): Status {
	const { pub, me, name } = m;
	if (m.story) return wait(m.story.title);
	if (m.note) return wait(m.note);
	if (m.shared || !pub) return m.shared ?? work('Setting up the table');
	/** Short enough for a phone's headline: the prompt names them with chips. */
	const others = m.waiting.length === 1 ? m.waiting[0] : `${m.waiting.length} players`;
	const phase = phaseOf(m);
	if (phase === 'keeping') {
		if (m.canKeep) return turn(`Keep ${pub.keep} of your ${pub.deal} deeds`);
		if (!pub.kept[me] && m.waiting.length) return wait(`Sealed. Waiting for ${others}`);
		return work('Opening everyone’s choices');
	}
	if (phase === 'trading') {
		if (m.composing) return turn(`Make an offer to ${m.offerTo ?? 'anyone'}`);
		if (pub.done[me]) return wait(m.waiting.length ? `${others} still trading` : 'Trading is over');
		if (m.pickLine) return turn(m.pickLine);
		return turn(m.offersToMe ? 'Answer, then Done' : 'Trade, then say Done');
	}
	if (phase === 'building') {
		if (m.canBuild) {
			if (m.tradePick !== null) return turn(`Lot for the ${TRADES[m.tradePick].name}`);
			if (m.lotPick !== null) return turn(`Pick a tile for lot ${m.lotPick + 1}`);
			if (m.planned) return turn(`${m.planned} ${m.planned === 1 ? 'shop' : 'shops'} planned`);
			return turn('Plan your shops');
		}
		if (!pub.done[me] && m.waiting.length) return wait(`Sealed. Waiting for ${others}`);
		if (!pub.done[me]) return work('Opening everyone’s plans');
		return wait(m.waiting.length ? `${others} still building` : 'Paying income');
	}
	return work('…');
}

export function hintOf(m: Moment): string {
	if (m.story) return m.story.sub ?? '';
	if (!m.pub || m.busy) return '';
	const phase = phaseOf(m);
	if (phase === 'keeping')
		return m.canKeep
			? 'Tap deeds or their lots. The rest go back to the deck.'
			: 'Everyone chooses in secret; the choices open together.';
	if (phase === 'trading') {
		if (m.composing) return 'Tap lots on the board, or pick them in the offer. Then Send.';
		if (m.pub.done[m.me]) return 'Others can still offer you trades until everyone is done.';
		return m.offersToMe
			? 'Answer it, or use Offer by a player, or tap a lot, to make your own. Then Done.'
			: 'Use Offer by a player, or tap a lot, to make an offer. Say Done when you’ve finished.';
	}
	if (phase === 'building') {
		if (!m.canBuild) return 'Everyone’s shops appear at once.';
		if (m.tradePick !== null) return 'Tap one of your glowing empty lots.';
		if (m.lotPick !== null) return 'Tap a tile in your hand to build it there.';
		return 'Pick a tile, then an empty lot of yours. Plans stay secret.';
	}
	return '';
}
