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
