/**
 * What another player's card says about their faction in one row: only what the map and their cards
 * in hand don't show, each as a picture and a number (`Rivals.svelte`). The Eyrie's Edict and the
 * Vagabond's items have rows of their own. Pure, from the public view.
 */
import type { Item, PublicView, Suit } from '#lib/engine/briarwood.js';
import { SUIT_NAME, SUPPORTERS, isWanderer, vagabondFor } from '../data.js';
import type { BwSymbol } from '../symbols.js';

export type Fact =
	| { id: string; sym: BwSymbol; value: number | string; tip: string }
	/** Suits still to come out (dens), or the Outcast. */
	| { id: string; sym?: BwSymbol; suits: Suit[]; tip: string };

export type Side =
	| { kind: 'facts'; facts: Fact[] }
	| { kind: 'edict' }
	| { kind: 'items'; items: { item: Item; up: boolean; damaged: boolean }[]; more: Fact[] };

const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);
const onMap = (pub: PublicView, b: string) =>
	pub.glades.reduce((a, g) => a + g.buildings.filter((x) => x === b).length, 0);

export function sideOf(pub: PublicView, seat: number): Side | null {
	const f = pub.players[seat]?.faction;
	if (!f) return null;
	const facts: Fact[] = [];
	const n = (sym: BwSymbol, value: number | string, tip: string, id: string = sym) =>
		facts.push({ id, sym, value, tip });
	if (f === 'eyrie') return { kind: 'edict' };
	if (isWanderer(f)) {
		const w = vagabondFor(pub, f);
		if (!w) return null;
		n('point', w.done.length, `Quests done: ${w.done.length}`);
		return { kind: 'items', items: w.items, more: facts };
	}
	if (f === 'marquise' && pub.marquise) {
		const [mill, workshop, lodge] = pub.marquise.built;
		n('mill', mill, `${mill} of 6 mills built: each makes a timber at Dawn`);
		n('workshop', workshop, `${workshop} of 6 workshops built: they craft`);
		n('lodge', lodge, `${lodge} of 6 lodges built: they recruit and draw`);
		n(
			'timber',
			pub.glades.reduce((a, g) => a + g.tokens.filter((t) => t === 'timber').length, 0),
			'Timber on the map'
		);
		n('warrior', pub.marquise.warriors, 'Warriors still in supply');
	} else if (f === 'alliance' && pub.alliance) {
		const a = pub.alliance;
		n(
			'supporter',
			a.supporters,
			`Supporters, face down: they pay for unrest and uprisings${a.dens.length === 3 ? ` (${SUPPORTERS} at most with no den)` : ''}`
		);
		n('captain', a.captains, 'Captains: a night raid each at Dusk');
		n('unrest', 10 - a.unrest, 'Unrest on the map');
		facts.push({
			id: 'dens',
			sym: 'den',
			suits: a.dens,
			tip: `Dens still to come: ${a.dens.map((s) => SUIT_NAME[s]).join(', ') || 'none'}`
		});
	} else if (f === 'cult' && pub.cult) {
		const c = pub.cult;
		facts.push({
			id: 'outcast',
			suits: c.outcast ? [c.outcast] : [],
			tip: c.outcast
				? `The Outcast is ${SUIT_NAME[c.outcast]}${c.hated ? ', and Hated' : ''}: the Cult acts there`
				: 'No Outcast yet'
		});
		n(
			'supporter',
			c.acolytes,
			'Acolytes: they pay for the Cult’s Dawn in Outcast glades',
			'acolytes'
		);
		n('garden', sum(c.gardens), 'Gardens on the map: they rule their glades');
	} else if (f === 'company' && pub.company) {
		const k = pub.company;
		n('coin', sum(k.funds), 'Funds, to spend on its turn');
		n('trade', 9 - sum(k.posts), 'Trade posts on the map');
		n(
			'card',
			k.prices.join('·'),
			'What a hand card, a ferry ride and mercenaries cost, in warriors',
			'prices'
		);
	} else if (f === 'duchy' && pub.duchy) {
		n(
			'captain',
			`${pub.duchy.swayed.length}/9`,
			'Ministers swayed: each acts every turn',
			'ministers'
		);
		n('citadel', onMap(pub, 'citadel'), 'Citadels on the map: more recruits at Dawn');
		n('market', onMap(pub, 'market'), 'Markets on the map: more cards at Dusk');
		n('warrior', pub.glades.at(-1)?.warriors[6] ?? 0, 'Warriors waiting in the Burrow', 'burrow');
	} else if (f === 'corvid' && pub.corvid) {
		n(
			'plot',
			pub.glades.filter((g) => g.tokens.includes('plot') && !g.plot).length,
			'Face-down plots on the map'
		);
		n(
			'point',
			pub.glades.filter((g) => g.plot).length,
			'Plots face up: they score at each flip',
			'up'
		);
		n('warrior', pub.corvid.warriors, 'Warriors still in supply');
	}
	return { kind: 'facts', facts };
}
