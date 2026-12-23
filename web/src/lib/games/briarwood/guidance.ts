/**
 * What to tell a player in their own faction's turn, when no question is pending and no action is
 * half planned: what the faction can do now, why it can't, and how it scores. Pure.
 */
import type { Column } from '#lib/engine/briarwood.js';
import { COLUMNS, COLUMN_NAME } from './data.js';
import { stuckLine, todoLine } from './edict.js';
import { edictActions, ofType } from './plan.js';
import type { Say } from './words.js';

/**
 * The Eyrie's Day: which cards are left and what to press or tap, the cause when one can't be
 * carried out, and crafting while it is still open (R7.5). Null once the Edict is done, or while
 * another action is chosen.
 */
export function edictHint(c: Say): string | null {
	const { pub, legal, turn, from, mode } = c;
	const column: Column | undefined = turn ? COLUMNS[turn.column] : undefined;
	if (!column || (mode && !mode.startsWith('col-'))) return null;
	const can = edictActions(legal, column).some((a) => a.type !== 'disgrace');
	const stuck = stuckLine(pub, turn!.seat);
	if (!can) return stuck ? `${stuck} Choose Disgrace.` : null;
	const craft = turn!.crafting && ofType(legal, 'craft').length > 0;
	const name = COLUMN_NAME[column];
	const tap =
		mode !== `col-${column}`
			? `Press ${name} in your actions.`
			: column !== 'move'
				? `Tap a marked glade to ${name.toLowerCase()} there.`
				: from === null
					? 'Tap a marked glade to move from.'
					: 'Now tap where they go.';
	return `${craft ? 'Craft first (tap a card) if you want. ' : ''}${todoLine(pub)} ${tap}`;
}

/** The Alliance's Dawn, Day and Dusk (R8.4 to R8.6). */
export function allianceHint(c: Say): string | null {
	const { pub, legal, stage, mode, from } = c;
	if (stage?.type === 'dawn') {
		if (stage.step === 0) {
			if (!ofType(legal, 'uprising').length)
				return 'Rising up needs unrest, a den of its suit and two supporters of it. Move on.';
			return from === null && mode
				? 'Tap a marked glade, or move on.'
				: 'Press it in your actions, or move on.';
		}
		if (!ofType(legal, 'stir').length)
			return 'Stirring takes supporters matching a glade beside your unrest. Move on.';
		return from === null && mode
			? 'Ringed glades can take unrest (any first, then beside it). Its suit’s supporters pay.'
			: 'Press Stir unrest, or move on.';
	}
	if (stage?.type === 'day') {
		if (ofType(legal, 'craft').length) return 'You can craft: tap a card. Or press Rally or Drill.';
		return pub.alliance?.captains
			? 'Rally turns cards into supporters; Drill adds a captain.'
			: 'No captain yet, so no night raids: Drill needs a den. Rally banks supporters.';
	}
	if (stage?.type === 'dusk' && stage.step === 0) return 'One night raid for each captain.';
	return null;
}

/** The Vagabond's Day (R9.5). */
export function vagabondHint(c: Say): string {
	const { pub, legal } = c;
	const place = pub.vagabond?.place;
	const acts = legal.some((a) => a.type !== 'next');
	if (!acts) return 'No ready item can pay for anything now: End Day. Dawn turns items face up.';
	if (place && 'forest' in place)
		return 'In a forest you can only move out. Ending your turn here repairs damaged items.';
	return 'Score by exploring ruins, quests, aid and crafting. A greyed action says why.';
}

const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);

/** The question of an expansion faction's step, in a few words; null for the shared ones. */
export function expansionTitle(c: Say): string | null {
	const n = c.actionsLeft;
	const left = (what: string) => (n > 1 ? `${n} ${what}s left` : n ? `Last ${what}` : null);
	switch (`${c.faction} ${c.step}`) {
		case 'cult conspire':
			return 'Use your acolytes?';
		case 'cult reveal':
			return 'Reveal cards';
		case 'cult rites':
			return ofType(c.legal, 'ritual').length ? 'Perform your rituals' : 'Rituals done';
		case 'duchy assembly':
			return left('Assembly action') ?? 'Assembly done';
		case 'duchy parliament':
			return ofType(c.legal, 'minister').length ? 'Your ministers act' : 'Parliament done';
		case 'duchy sway':
			return ofType(c.legal, 'sway').length ? 'Sway a minister?' : 'No minister to sway';
		case 'corvid birdsong':
			return ofType(c.legal, 'flip').length
				? 'Flip a plot?'
				: ofType(c.legal, 'muster').length
					? 'Recruit with a card?'
					: null;
		case 'corvid day':
			return c.stage?.type === 'dusk' ? 'Exert, or draw?' : (left('action') ?? 'End your Day');
		case 'company day':
			return ofType(c.legal, 'fund').length ? 'Spend your funds' : 'Out of funds';
		case 'company prices':
			return 'Set your prices';
	}
	return null;
}

/** What an expansion faction can do now, and how it scores from it. */
export function expansionHint(c: Say): string | null {
	const { pub, legal } = c;
	const has = (t: Parameters<typeof ofType>[1]) => ofType(legal, t).length > 0;
	switch (`${c.faction} ${c.step}`) {
		case 'cult conspire':
			return has('crusade') || has('convert') || has('sanctify')
				? 'They act in Outcast glades. Keep some for a dearer one, or spend them now.'
				: 'Nothing they can do in the Outcast glades now. Move on.';
		case 'cult rites':
			return has('ritual')
				? 'Tap a revealed card on your board to use it, or press a ritual.'
				: 'Cards you didn’t spend come back at Dusk, when you craft.';
		case 'duchy assembly':
			return c.actionsLeft
				? 'Citadels and markets only reveal a card; digging spends one.'
				: 'Your swayed ministers come next.';
		case 'duchy parliament':
			return has('minister')
				? 'Press a marked minister on your board. Each acts once, in any order.'
				: 'No minister left who can act.';
		case 'duchy sway':
			return has('sway')
				? 'Press a marked minister: they act every turn from the next one, and score now.'
				: 'Needs cards matching glades that hold your pieces.';
		case 'corvid birdsong':
			return has('flip')
				? 'It scores a point for every plot then face up. Tap one of the marked glades.'
				: has('muster')
					? 'A warrior in every glade of the card’s suit, once a turn.'
					: null;
		case 'corvid day':
			if (c.stage?.type === 'dusk') return 'One more action now means no cards this turn.';
			return c.actionsLeft
				? 'Plots score when flipped at Dawn: lay them where your warriors can stay.'
				: null;
		case 'company day':
			return has('fund')
				? 'Trade posts score. Unspent funds score one per two at Dawn, once a post is out.'
				: 'Funds come back when players buy your services.';
		case 'company prices':
			return sum(pub.company?.payments ?? []) || pub.company?.placed
				? 'Press a price on your board. Buyers pay it in warriors, which become your funds.'
				: 'Press a price on your board, then confirm.';
	}
	return null;
}
