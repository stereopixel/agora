import { describe, expect, test } from 'bun:test';
import views from '#lib/design/briarwood-views.json';
import type { PublicView } from '#lib/engine/briarwood.js';
import { blocked, disgraceCost, recruitShort, slotsLeft, stuckLine, todoLine } from './edict.js';

const all = views as unknown as Record<string, { me: number; public: PublicView }>;
/** The Eyrie's Day: one eyrie in glade 12 (a Fox glade) holding all its warriors on the board. */
function eyrie(change: (pub: PublicView) => void = () => {}) {
	const pub = structuredClone(all.eyrie.public);
	change(pub);
	return pub;
}
const ME = all.eyrie.me;

describe('why an Edict card can’t be carried out', () => {
	test('nothing blocks a recruit with warriors left and an eyrie of the suit', () => {
		expect(blocked(eyrie(), ME, 'recruit', 'fox')).toBeNull();
		expect(blocked(eyrie(), ME, 'recruit', 'bird')).toBeNull();
	});

	test('an empty supply is named', () => {
		const pub = eyrie((p) => (p.eyrie!.warriors = 0));
		expect(blocked(pub, ME, 'recruit', 'fox')).toBe('no warriors left in your supply');
	});

	test('no eyrie of the suit is named', () => {
		expect(blocked(eyrie(), ME, 'recruit', 'mouse')).toBe('no eyrie in a Mouse glade');
	});

	test('a move needs your warriors in a glade of the suit', () => {
		expect(blocked(eyrie(), ME, 'move', 'fox')).toBeNull();
		expect(blocked(eyrie(), ME, 'move', 'mouse')).toBe(
			'no warriors of yours can move out of a Mouse glade'
		);
	});

	test('a battle needs an enemy beside your warriors', () => {
		expect(blocked(eyrie(), ME, 'battle', 'fox')).toBe(
			'no enemy in a Fox glade where you have warriors'
		);
		const pub = eyrie((p) => (p.glades[11].warriors[0] = 1));
		expect(blocked(pub, ME, 'battle', 'fox')).toBeNull();
	});

	test('a build needs a ruled glade of the suit with room and no eyrie', () => {
		expect(blocked(eyrie(), ME, 'build', 'fox')).toBe(
			'no Fox glade you rule has a free slot and no eyrie'
		);
		const pub = eyrie((p) => (p.glades[8].warriors = [0, 2, 0, 0, 0, 0, 0, 0, 0]));
		expect(blocked(pub, ME, 'build', 'fox')).toBeNull();
	});
});

describe('what the Eyrie is told', () => {
	test('the cards left in the column are named with their suits', () => {
		const pub = eyrie();
		expect(slotsLeft(pub).map((s) => s.name)).toContain('a Steward');
		expect(todoLine(pub)).toContain('Steward (any glade)');
	});

	test('a stuck card is named with its cause', () => {
		const pub = eyrie((p) => {
			p.eyrie!.warriors = 0;
			p.turn!.column = 0;
			p.turn!.todo = [{ column: 'recruit', card: null }];
		});
		expect(stuckLine(pub, ME)).toBe('A Steward can’t recruit: no warriors left in your supply.');
		expect(stuckLine(eyrie(), ME)).toBeNull();
	});

	test('an Orator short of warriors is warned before recruiting', () => {
		const pub = eyrie((p) => {
			p.eyrie!.lord = 'orator';
			p.eyrie!.warriors = 1;
		});
		expect(recruitShort(pub)).toEqual({ need: 2, left: 1 });
		expect(recruitShort(eyrie())).toBeNull();
	});

	test('disgrace costs a point per Bird card, Stewards included, never below zero', () => {
		const none = disgraceCost(eyrie(), ME);
		expect(none.birds).toBeGreaterThanOrEqual(2);
		expect(none.text).toContain('2 Stewards');
		const zero = disgraceCost(
			eyrie((p) => (p.players[ME].score = 0)),
			ME
		);
		expect(zero.lost).toBe(0);
		expect(zero.text).toContain('stays at 0');
		const rich = disgraceCost(
			eyrie((p) => (p.players[ME].score = 10)),
			ME
		);
		expect(rich.lost).toBe(rich.birds);
	});
});
