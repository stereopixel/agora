import { describe, expect, test } from 'bun:test';
import views from '#lib/design/briarwood-views.json';
import type { PublicView } from '#lib/engine/briarwood.js';
import { battleNotes, hostileGround, moveNotes, strikeNotes, walkNotes } from './warnings.js';

const all = views as unknown as Record<string, { me: number; public: PublicView }>;
/** The Marquise view, with a Vagabond sat in another seat and glade 0 set up to order. */
function woods(change: (p: PublicView) => void) {
	const pub = structuredClone(all['marquise'].public);
	pub.players[0].faction = 'marquise';
	pub.players[1].faction = 'vagabond';
	pub.glades[0] = {
		...pub.glades[0],
		warriors: [2, 0, 0, 0, 0, 0, 0, 0, 0],
		buildings: [],
		tokens: []
	};
	pub.vagabond = {
		character: 'warden',
		place: { glade: 0 },
		items: [{ item: 'sword', up: true, damaged: false, ruin: false }],
		standing: ['wary', 'wary', 'wary'],
		aided: [0, 0, 0],
		coalition: null,
		scorched: [],
		shunned: [],
		quests: [],
		done: [],
		questDeck: 0,
		partners: []
	};
	change(pub);
	return pub;
}

describe('what a move warns of', () => {
	test('a Vagabond’s attack that would turn a faction Hostile', () => {
		const pub = woods(() => {});
		expect(battleNotes(pub, 1, 0, 0).join(' ')).toContain('turns the Marquise Hostile');
		pub.vagabond!.standing[0] = 'hostile';
		expect(battleNotes(pub, 1, 0, 0).join(' ')).not.toContain('turns the');
	});

	test('an undefended glade takes an extra hit (R4.3.5.II)', () => {
		const pub = woods((p) => {
			p.glades[0].warriors = [0, 0, 0, 0, 0, 0, 0, 0, 0];
			p.glades[0].buildings = ['mill'];
		});
		expect(battleNotes(pub, 1, 0, 0).join(' ')).toContain('defenceless');
		expect(battleNotes(pub, 1, 0, 0).join(' ')).toContain('scores 1');
	});

	test('moving or striking into unrest owes a card (R8.2.6)', () => {
		const pub = woods((p) => {
			p.glades[0].tokens = ['unrest'];
			p.players[1].faction = 'alliance';
		});
		expect(moveNotes(pub, 0, [{ to: 0 }])[0]).toContain('owe the Alliance');
		expect(moveNotes(pub, 1, [{ to: 0 }])).toEqual([]);
		expect(strikeNotes(pub, 1, 'unrest', 0)[0]).toContain('owe the Alliance');
	});

	test('hostile ground costs a second boots, but not on the free slink', () => {
		const pub = woods((p) => (p.vagabond!.standing[0] = 'hostile'));
		expect(hostileGround(pub, 0)).toEqual(['marquise']);
		expect(walkNotes(pub, 0, false, null)[0]).toContain('2 boots');
		expect(walkNotes(pub, 0, true, null)).toEqual([]);
	});
});
