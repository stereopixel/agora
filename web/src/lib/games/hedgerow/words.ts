/** What the bar says at a Hedgerow table. Pure. */
import type { Action, PublicView, Step } from '#lib/engine/hedgerow.js';
import { bird } from './data.js';
import { HABITAT_NAME } from './text.js';

export interface Ctx {
	pub: PublicView;
	legal: readonly Action[];
	step: Step | null;
	/** Birds, foods and studies kept so far, setting up. */
	kept: number;
	foods: number;
	study: boolean;
	/** The bird picked to play, and whether its space is too. */
	bird: number | null;
	placed: boolean;
	/** Eggs the picked bird's space costs. */
	spends: number;
	/** Play a bird was pressed. */
	choosing: boolean;
	/** Eggs laid out, of how many; birds picked to drop. */
	laid: number;
	/** A food can buy one more egg. */
	buys: boolean;
	toLay: number;
	dropped: number;
}

const n = (k: number, one: string, many = `${one}s`) => `${k} ${k === 1 ? one : many}`;

export function headline(c: Ctx): string {
	if (c.pub.phase === 'keeping') {
		const food = 5 - c.kept - c.foods;
		if (food > 0) return c.kept || c.foods ? `Keep ${food} more` : 'Keep five, and a study';
		return c.study ? 'Keep these?' : 'Now keep a study';
	}
	if (c.choosing) return 'Which bird?';
	if (c.bird !== null) return c.placed ? `Play the ${bird(c.bird).name}` : `Where does it live?`;
	const s = c.step;
	if (!s) return 'Your turn';
	switch (s.type) {
		case 'dice':
			return s.left > 1 ? `Take ${s.left} dice` : 'Take a die';
		case 'from':
			return 'Roll the birdfeeder first?';
		case 'any':
			return s.left > 1 ? `Choose ${s.left} foods` : 'Choose a food';
		case 'lay':
			return c.laid < c.toLay
				? `Lay ${n(c.toLay - c.laid, c.laid ? 'more egg' : 'egg')}`
				: `Lay ${c.toLay === 1 ? 'it' : 'them'} here?`;
		case 'draw':
			return s.left > 1 ? `Draw ${s.left} birds` : 'Draw a bird';
		case 'extra':
			return s.habitat === 'copse' ? 'A bird for one more die?' : 'An egg for one more bird?';
		case 'swap':
			return `Use the ${bird(s.bird).name}?`;
		case 'confirm':
			return `Use the ${bird(s.bird).name}?`;
		case 'first':
			return 'Who takes a die first?';
		case 'copy':
			return s.hunts ? 'Copy which hunt?' : 'Copy which call?';
		case 'more':
			return 'Play another bird here?';
		case 'study':
			return 'Keep one study';
		case 'deal':
			return 'Take a bird';
		case 'drop':
			return `Discard ${n(s.count, 'bird')}`;
		case 'move':
			return `Move the ${name(c.pub, s)}?`;
	}
}

const name = (pub: PublicView, s: Extract<Step, { type: 'move' }>) => {
	const row =
		pub.players[pub.ask?.seat ?? 0].rows[['copse', 'meadow', 'mere'].indexOf(s.spot.habitat)];
	const p = row[s.spot.col];
	return p ? bird(p.bird).name : 'bird';
};

export function hint(c: Ctx): string {
	if (c.pub.phase === 'keeping') return 'Birds and foods together make five.';
	if (c.choosing) return 'Tap a marked bird in your hand.';
	if (c.bird !== null) {
		if (!c.placed) return 'Tap a marked space.';
		return c.spends
			? `It costs ${n(c.spends, 'egg')}. Tap another bird to take from it instead.`
			: 'What it costs is marked on your food.';
	}
	const s = c.step;
	if (!s) return 'Play a bird, or use a habitat and hear its birds.';
	switch (s.type) {
		case 'dice':
			return 'Tap a die in the birdfeeder.';
		case 'from':
			return 'Its dice are all alike, so you may roll all five to look for what you need.';
		case 'any':
			return 'Tap it in your food.';
		case 'lay':
			return c.laid < c.toLay
				? `Tap your birds.${c.buys ? ' A food buys one more.' : ''}`
				: 'Then the birds of the Meadow call.';
		case 'draw':
			return s.drop
				? 'From the tray or the deck. You discard as many at the end of your turn.'
				: 'From the bird tray, or unseen from the deck.';
		case 'extra':
			return s.habitat === 'copse'
				? 'Tap a bird in your hand to discard it.'
				: 'Tap a bird that has an egg to spare.';
		case 'swap':
			return 'Tap what you give, or leave it.';
		case 'confirm':
			return 'Others gain something too.';
		case 'copy':
			return `Tap a bird in ${HABITAT_NAME[s.spot.habitat]}.`;
		case 'more':
			return 'At its full cost. Pick it in your hand.';
		case 'drop':
			return `${c.dropped} of ${s.count} picked.`;
		case 'move':
			return 'Tap the space it goes to, or leave it.';
		default:
			return '';
	}
}

/** The word on the button that says no. */
export function noWord(s: Step | null): string {
	if (s?.type === 'dice' || s?.type === 'draw' || s?.type === 'lay' || s?.type === 'any')
		return 'Take none';
	return 'No';
}
