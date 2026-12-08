/** A card opened to be read: the move it offers now, why it offers none, and when it can. Pure. */
import type { Action, Faction, PublicView, Stage, Turn } from '#lib/engine/briarwood.js';
import { ITEM_NAME, RULES, costText, type cardOf, isWanderer } from '../data.js';
import { ofType } from '../plan.js';

type Card = NonNullable<ReturnType<typeof cardOf>>;

/** Craft it, play a kept card, or play a dominance card. */
export function readAction(legal: Action[], card: number): Action | null {
	return (
		ofType(legal, 'coalition').find((a) => a.card === card) ??
		ofType(legal, 'craft').find((a) => a.card === card) ??
		ofType(legal, 'activate').find((a) => a.card === card) ??
		null
	);
}

export function readWhy(c: {
	def: Card | undefined;
	action: Action | null;
	busy: boolean;
	myTurn: boolean;
	stage: Stage | null;
	turn: Turn | null;
	faction: Faction | null;
	pub: PublicView | null;
}): string | null {
	const { def, faction, turn } = c;
	if (!def) return 'Hidden';
	if (c.action) return null;
	if (c.busy) return 'Wait for the table';
	if (!c.myTurn || c.stage?.type !== 'day') return 'You can only craft in your own Day';
	const kind = def.kind;
	if (kind.type === 'ambush') return 'Played when you are attacked';
	if (kind.type === 'dominance')
		return isWanderer(faction)
			? `Forms a coalition: needs ${RULES.dominancePoints} points and four players`
			: `Needs ${RULES.dominancePoints} points, in your Day`;
	if (kind.type === 'item' && !c.pub?.items.some(([i, n]) => i === kind.item && n > 0))
		return `No ${ITEM_NAME[kind.item].toLowerCase()} left in the supply`;
	if (faction === 'eyrie' && turn && !turn.crafting) return 'The Eyrie crafts before its Edict';
	if (faction === 'marquise' && turn && !turn.crafting)
		return 'The Marquise crafts before its actions';
	if (isWanderer(faction)) return 'Needs a ready hammer for each icon, all matching your glade';
	const piece: Partial<Record<Faction, string>> = {
		marquise: 'workshops',
		eyrie: 'eyries',
		alliance: 'unrest tokens',
		cult: 'gardens',
		company: 'funds on trade post tracks'
	};
	const kept = kind.type === 'persistent' ? ', and no copy of it already kept' : '';
	return `Needs unused ${(faction && piece[faction]) || 'crafting pieces'} in glades matching its cost (${costText(def.cost)})${kept}`;
}

export function readWhen(def: Card, faction: Faction | null): string {
	if (def.kind.type === 'ambush') return 'When you are attacked (or to foil one).';
	if (def.kind.type === 'dominance')
		return isWanderer(faction)
			? `In your Day, with ${RULES.dominancePoints} or more points: join the player with the fewest (four players).`
			: `In your Day, with ${RULES.dominancePoints} or more points.`;
	switch (faction) {
		case 'vagabond':
			return 'In your Day, exhausting a hammer for each icon, in a glade matching them all.';
		case 'eyrie':
			return 'In your Day, before the Edict, with eyries matching its cost.';
		case 'alliance':
			return 'In your Day, with unrest in glades matching its cost.';
		default:
			return 'In your Day, before your actions, with workshops matching its cost.';
	}
}
