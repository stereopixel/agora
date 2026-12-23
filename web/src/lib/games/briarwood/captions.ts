/**
 * What the bar says while a story step plays (`story.ts`): what happened in a few plain words, then
 * its detail. "You" for you. Pure, from public events only.
 */
import type { Event, Faction, PublicView } from '#lib/engine/briarwood.js';
import {
	FACTION_SHORT,
	ITEM_NAME,
	LORD_NAME,
	LORD_TEXT,
	SERVICE_NAME,
	SUIT_NAME,
	cardOf,
	cardText,
	pieceName,
	questOf
} from './data.js';
import { eventText } from './eventText.logic.js';
import { MINISTER_NAME } from './underworld.js';

export interface Caption {
	title: string;
	sub?: string;
}
export interface Teller {
	me: number;
	name: (seat: number) => string;
}
export type Removed = Extract<Event, { type: 'removed' }>;

const s = (n: number) => (n === 1 ? '' : 's');
export const count = (n: number, one: string) => `${n} ${one}${s(n)}`;
const cards = (faces: number[]) => faces.map((f) => cardOf(f)?.name ?? 'a card').join(', ');

/** "You move", "Ada moves". */
export function doing(t: Teller, seat: number, verb: string, third = `${verb}s`): string {
	return seat === t.me ? `You ${verb}` : `${t.name(seat)} ${third}`;
}
export const obj = (t: Teller, seat: number) => (seat === t.me ? 'you' : t.name(seat));
const their = (t: Teller, seat: number) => (seat === t.me ? 'your' : `${t.name(seat)}’s`);

/** Who plays a faction, by name; the faction when nobody does. */
function holder(pub: PublicView, f: Faction, t: Teller): string {
	const seat = pub.players.findIndex((p) => p.faction === f);
	return seat < 0 ? `The ${FACTION_SHORT[f]}` : seat === t.me ? 'You' : t.name(seat);
}

/** "Ada loses 2 warriors, a mill." */
export function lossText(pub: PublicView, e: Removed, t: Teller): string {
	const who = holder(pub, e.faction, t);
	const what = [
		e.warriors ? count(e.warriors, 'warrior') : '',
		...e.buildings.map(pieceName),
		...e.tokens.map(pieceName)
	].filter(Boolean);
	return `${who} ${who === 'You' || who.startsWith('The ') ? 'lose' : 'loses'} ${what.join(', ')}`;
}

/** The caption of one event, or of several alike (`n` of them); null: nothing worth a step. */
export function captionOf(e: Event, pub: PublicView, t: Teller, n = 1): Caption | null {
	const at = (g: number) => `glade ${g + 1}`;
	switch (e.type) {
		case 'picked':
			return { title: `${doing(t, e.seat, 'play')} the ${FACTION_SHORT[e.faction]}` };
		case 'moved':
			return {
				title: `${doing(t, e.seat, 'move')} ${count(e.count, 'warrior')}`,
				sub: `From ${at(e.from)} to ${at(e.to)}`
			};
		case 'placed': {
			const piece = e.building ? pieceName(e.building) : e.token ? pieceName(e.token) : '';
			if (n > 1)
				return {
					title: piece
						? `${doing(t, e.seat, 'place')} ${piece} in ${n} glades`
						: `${doing(t, e.seat, 'recruit')} in ${n} glades`
				};
			if (e.building)
				return {
					title: `${doing(t, e.seat, 'build')} ${/^[aeiou]/i.test(piece) ? 'an' : 'a'} ${piece}`,
					sub: `In ${at(e.glade)}`
				};
			if (e.token)
				return { title: `${doing(t, e.seat, 'place')} ${piece}`, sub: `In ${at(e.glade)}` };
			return {
				title: `${doing(t, e.seat, 'recruit')} ${count(e.warriors, 'warrior')}`,
				sub: `In ${at(e.glade)}`
			};
		}
		case 'battle':
			return {
				title: `${doing(t, e.attacker, 'attack')} ${obj(t, e.defender)}`,
				sub: `In ${at(e.glade)}`
			};
		case 'ambushed':
			return e.foiled
				? {
						title: 'Ambush foiled',
						sub: `${doing(t, e.seat, 'answer')} with an ambush card of the same suit`
					}
				: { title: `${doing(t, e.seat, 'spring')} an ambush!`, sub: 'Two hits before the dice' };
		case 'removed':
			return { title: lossText(pub, e, t), sub: `In ${at(e.glade)}` };
		case 'mended':
			return { title: `${count(e.count, 'warrior')} saved`, sub: 'They go to the dam instead' };
		case 'crafted':
			return {
				title: `${doing(t, e.seat, 'craft')} ${cardOf(e.face)?.name ?? 'a card'}`,
				sub: cardOf(e.face) ? cardText(cardOf(e.face)!) : undefined
			};
		case 'scored':
			return {
				title:
					e.points > 0
						? `${doing(t, e.seat, 'score')} ${count(e.points, 'point')}`
						: `${doing(t, e.seat, 'lose')} ${count(-e.points, 'point')}`
			};
		case 'drew':
			return { title: `${doing(t, e.seat, 'draw')} ${count(e.count, 'card')}` };
		case 'discarded':
			return {
				title: `${doing(t, e.seat, 'discard')} ${count(e.faces.length, 'card')}`,
				sub: cards(e.faces)
			};
		case 'dominance':
			return {
				title: `${doing(t, e.seat, 'play')} ${cardOf(e.face)?.name ?? 'a dominance card'}`,
				sub: 'No more points: they win by holding glades at the start of a Dawn'
			};
		case 'edict':
			return { title: `${doing(t, e.seat, 'add')} to the Edict`, sub: cards(e.faces) };
		case 'disgraced':
			return {
				title: `${doing(t, e.seat, 'fall')} into disgrace`,
				sub: `The Edict couldn’t be carried out: ${count(e.lost, 'point')} lost, and it starts over`
			};
		case 'lord':
			return {
				title: `${doing(t, e.seat, 'choose')} the ${LORD_NAME[e.lord]}`,
				sub: LORD_TEXT[e.lord].text
			};
		case 'robbed':
			return { title: `${doing(t, e.thief, 'take')} a card from ${obj(t, e.victim)}` };
		case 'looked':
			return { title: `${doing(t, e.seat, 'look')} at ${their(t, e.target)} hand` };
		case 'supporter':
			return {
				title: `${doing(t, e.seat, 'gain')} ${n === 1 ? 'a supporter' : `${n} supporters`}`
			};
		case 'uprising':
			return {
				title: `Uprising in ${at(e.glade)}!`,
				sub: `${doing(t, e.seat, 'raise')} a den and clear${e.seat === t.me ? '' : 's'} the glade`
			};
		case 'captain':
			return { title: `${doing(t, e.seat, 'train')} a captain` };
		case 'wandered':
			return 'glade' in e.to
				? { title: `${doing(t, e.seat, 'walk')} to ${at(e.to.glade)}` }
				: { title: `${doing(t, e.seat, 'slip')} into a forest` };
		case 'explored':
			return {
				title: `${doing(t, e.seat, 'search', 'searches')} the ruin in ${at(e.glade)}`,
				sub: e.item ? `Found: ${ITEM_NAME[e.item].toLowerCase()}` : 'Nothing there'
			};
		case 'quest':
			return {
				title: `${doing(t, e.seat, 'finish', 'finishes')} a quest`,
				sub: questOf(e.face)?.name
			};
		case 'aided':
			return { title: `${doing(t, e.seat, 'give')} ${obj(t, e.target)} a card in aid` };
		case 'regard': {
			const who = holder(pub, e.faction, t);
			const are = who === 'You' || who.startsWith('The ') ? 'are' : 'is';
			if (e.standing === 'hostile') return { title: `${who} ${are} now hostile to the Vagabond` };
			if (e.standing === 'allied') return { title: `${who} ${are} now allied with the Vagabond` };
			return null;
		}
		case 'exposed':
			return {
				title: `${doing(t, e.seat, 'guess', 'guesses')} at the plot in ${at(e.glade)}`,
				sub: e.hit ? 'Right: it is removed' : 'Wrong: the plot stays'
			};
		case 'flipped':
			return { title: `A ${e.plot} plot is turned up`, sub: `In ${at(e.glade)}` };
		case 'swayed':
			return { title: `${doing(t, e.seat, 'win')} over the ${MINISTER_NAME[e.minister]}` };
		case 'failed':
			return { title: `The ${MINISTER_NAME[e.minister]} goes home` };
		case 'outcast':
			return {
				title: `${SUIT_NAME[e.suit]} is the Outcast`,
				sub: e.hated ? 'And Hated: each conspiracy costs one less' : undefined
			};
		case 'bought':
			return { title: `${doing(t, e.seat, 'buy')} ${SERVICE_NAME[e.service].toLowerCase()}` };
		case 'revealed':
			return {
				title: `${doing(t, e.seat, 'reveal')} ${count(e.faces.length, 'card')}`,
				sub: cards(e.faces)
			};
		case 'forfeit':
			return {
				title: `${doing(t, e.seat, 'forfeit')}`,
				sub: 'A claim about a hidden card was false'
			};
		case 'turn':
			return null;
		default:
			return { title: eventText(e, (x) => (x === t.me ? 'You' : t.name(x))) };
	}
}
