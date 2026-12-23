import type { Event } from '#lib/engine/briarwood.js';
import {
	FACTION_NAME,
	FACTION_SHORT,
	ITEM_NAME,
	LORD_NAME,
	STANDING_NAME,
	SERVICE_NAME,
	SUIT_NAME,
	cardOf,
	pieceName,
	questOf
} from './data.js';
import { MINISTER_NAME } from './underworld.js';

/** The log line for an event; `name` is the table's seat name. */
/** "Ada attacks", "You attack". */
export const attacks = (who: string) => `${who} ${who === 'You' ? 'attack' : 'attacks'}`;

export function eventText(e: Event, name: (seat: number) => string): string {
	switch (e.type) {
		case 'picked':
			return `${name(e.seat)} plays the ${FACTION_NAME[e.faction]}`;
		case 'moved':
			return `${name(e.seat)} moved ${e.count} from glade ${e.from + 1} to ${e.to + 1}`;
		case 'placed':
			return `${name(e.seat)} placed ${e.building ? pieceName(e.building) : e.token ? pieceName(e.token) : `${e.warriors} warrior${e.warriors > 1 ? 's' : ''}`} in glade ${e.glade + 1}`;
		case 'battle':
			return `${attacks(name(e.attacker))} ${name(e.defender)} in glade ${e.glade + 1}`;
		case 'ambushed':
			return e.foiled ? `${name(e.seat)} foiled the ambush` : `${name(e.seat)} sprang an ambush`;
		case 'rolled':
			return `Rolled ${e.dice[0]} and ${e.dice[1]}: ${e.attacker} hit${e.attacker === 1 ? '' : 's'} and ${e.defender} back`;
		case 'removed':
			return `${FACTION_SHORT[e.faction]} lost ${[e.warriors ? `${e.warriors} warrior${e.warriors > 1 ? 's' : ''}` : '', ...e.buildings.map(pieceName), ...e.tokens.map(pieceName)].filter(Boolean).join(', ')} in glade ${e.glade + 1}`;
		case 'mended':
			return `${e.count} warrior${e.count > 1 ? 's' : ''} saved at the dam`;
		case 'crafted':
			return `${name(e.seat)} crafted ${cardOf(e.face)?.name ?? 'a card'}`;
		case 'scored':
			return `${name(e.seat)} ${e.points > 0 ? `+${e.points}` : e.points}`;
		case 'drew':
			return `${name(e.seat)} drew ${e.count}`;
		case 'discarded':
			return `${name(e.seat)} discarded ${e.faces.map((f) => cardOf(f)?.name).join(', ')}`;
		case 'dominance':
			return `${name(e.seat)} played ${cardOf(e.face)?.name}`;
		case 'edict':
			return `${name(e.seat)} added ${e.faces.map((f) => cardOf(f)?.name).join(' and ')} to the Edict`;
		case 'disgraced':
			return `${name(e.seat)} fell into disgrace (Bird cards on the Edict: ${e.lost})`;
		case 'lord':
			return `${name(e.seat)} chose the ${LORD_NAME[e.lord]}`;
		case 'robbed':
			return `${name(e.thief)} robbed ${name(e.victim)}`;
		case 'looked':
			return `${name(e.seat)} looked at ${name(e.target)}’s hand`;
		case 'turn':
			return `${name(e.seat)}’s turn`;
		case 'supporter':
			return `${name(e.seat)} gained a supporter`;
		case 'uprising':
			return `${name(e.seat)} rose up in glade ${e.glade + 1}`;
		case 'captain':
			return `${name(e.seat)} drilled a captain`;
		case 'noMatch':
			return `${name(e.seat)} had no card matching glade ${e.glade + 1}`;
		case 'wandered':
			return 'glade' in e.to
				? `${name(e.seat)} went to glade ${e.to.glade + 1}`
				: `${name(e.seat)} slipped into a forest`;
		case 'explored':
			return e.item
				? `${name(e.seat)} found a ${ITEM_NAME[e.item].toLowerCase()} in the ruin of glade ${e.glade + 1}`
				: `${name(e.seat)} searched the ruin of glade ${e.glade + 1}`;
		case 'quest':
			return `${name(e.seat)} completed ${questOf(e.face)?.name ?? 'a quest'}`;
		case 'aided':
			return `${name(e.seat)} aided ${name(e.target)}`;
		case 'regard':
			return `The ${FACTION_SHORT[e.faction]} now count the Vagabond ${STANDING_NAME[e.standing].toLowerCase()}`;
		case 'damaged':
			return `${e.count} of the Vagabond’s items damaged`;
		case 'took':
			return `${name(e.seat)} took ${cardOf(e.face)?.name ?? 'a card'} from the discards`;
		case 'coalition':
			return `${name(e.seat)} joined ${name(e.partner)} in a coalition`;
		case 'forfeit':
			return `${name(e.seat)} claimed falsely about a hidden card and forfeits`;
		case 'enlisted':
			return `${name(e.seat)} enlisted the Arbiter`;
		case 'instigated':
			return `${name(e.seat)} made ${name(e.aggressor)} fight ${name(e.defender)}`;
		case 'scorched':
			return `${name(e.seat)} burned glade ${e.glade + 1}`;
		case 'order':
			return `The Mechanical Marquise turns up ${cardOf(e.face)?.name ?? 'an order'}`;
		case 'priced':
			return `${name(e.seat)} set the prices: ${e.prices.join(' · ')}`;
		case 'exported':
			return `${name(e.seat)} exported ${cardOf(e.face)?.name ?? 'a card'} for a warrior`;
		case 'bought':
			return `${name(e.seat)} bought ${SERVICE_NAME[e.service].toLowerCase()}`;
		case 'outcast':
			return `${SUIT_NAME[e.suit]} is the Outcast${e.hated ? ', and Hated' : ''}`;
		case 'flipped':
			return `A ${e.plot} plot is flipped in glade ${e.glade + 1}`;
		case 'exposed':
			return e.hit
				? `${name(e.seat)} exposed the plot in glade ${e.glade + 1}`
				: `${name(e.seat)} guessed wrong about the plot in glade ${e.glade + 1}`;
		case 'swayed':
			return `${name(e.seat)} swayed the ${MINISTER_NAME[e.minister]}`;
		case 'failed':
			return `${name(e.seat)}'s ${MINISTER_NAME[e.minister]} goes home`;
		case 'revealed':
			return `${name(e.seat)} revealed ${e.faces.map((f) => cardOf(f)?.name).join(', ')}`;
	}
}
