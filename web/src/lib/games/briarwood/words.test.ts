import { describe, expect, test } from 'bun:test';
import views from '#lib/design/briarwood-views.json';
import type { Action, PublicView } from '#lib/engine/briarwood.js';
import { headline, hintFor, waitingHint, type Say } from './words.js';

const all = views as unknown as Record<string, { me: number; public: PublicView; legal: Action[] }>;

function say(key: string, more: Partial<Say> = {}): Say {
	const v = all[key];
	const pub = v.public;
	const turn = pub.turn ?? null;
	return {
		pub,
		legal: v.legal,
		faction: pub.players[v.me]?.faction ?? null,
		stage: turn?.seat === v.me ? turn.stage : null,
		turn,
		myPrompt: pub.prompts[0]?.seat === v.me ? pub.prompts[0] : null,
		mode: null,
		draft: null,
		move: null,
		from: null,
		moves: 0,
		doing: null,
		mill: null,
		wide: true,
		fewer: false,
		retap: false,
		share: false,
		companions: 0,
		targetChoices: 0,
		keeping: false,
		edicting: false,
		edictCard: false,
		discardNeed: 0,
		trimNeed: 0,
		itemNeed: 0,
		itemMode: null,
		timber: null,
		spend: 0,
		actionsLeft: 0,
		step: null,
		...more
	};
}

describe('what the prompt says', () => {
	test('every state has a short question and something to do', () => {
		for (const [key, v] of Object.entries(all)) {
			if (!v.legal.length) continue;
			expect(headline(say(key)).length).toBeGreaterThan(3);
			expect(hintFor(say(key)).length).toBeGreaterThan(5);
		}
	});

	test('counts the Marquise’s actions', () => {
		expect(headline(say('marquise', { actionsLeft: 3 }))).toBe('Take 3 actions');
		expect(headline(say('marquise', { actionsLeft: 1 }))).toBe('Take your last action');
	});

	test('asks for the second leg of a march', () => {
		expect(hintFor(say('marquise', { mode: 'march', moves: 1 }))).toContain('second move');
		expect(hintFor(say('marquise', { mode: 'march', from: 2 }))).toBe('Now tap where they go.');
	});
});

describe('the Eyrie’s Day', () => {
	const day = (change: (s: Say) => void = () => {}) => {
		const s = say('eyrie', { mode: 'col-move' });
		s.pub = structuredClone(s.pub);
		s.turn = s.pub.turn!;
		change(s);
		return s;
	};

	test('names the cards left to carry out', () => {
		expect(hintFor(day())).toContain('To do: Steward (any glade)');
		expect(hintFor(day())).toContain('to move from');
	});

	test('says why a card is stuck and points at Disgrace', () => {
		const s = day((s) => {
			s.pub.eyrie!.warriors = 0;
			s.turn!.column = 0;
			s.turn!.todo = [{ column: 'recruit', card: null }];
			s.legal = [{ type: 'disgrace', slot: { column: 'recruit', card: null } }];
			s.mode = 'col-recruit';
		});
		expect(hintFor(s)).toBe(
			'A Steward can’t recruit: no warriors left in your supply. Choose Disgrace.'
		);
	});

	test('says what another player is on', () => {
		const pub = day().pub;
		pub.waiting = 1;
		expect(waitingHint(pub, () => 'Bo')).toBe('The Eyrie Dynasties carries out its Edict: Move.');
	});

	test('with no column chosen, says to press it rather than tap a ring', () => {
		const s = day((s) => (s.mode = null));
		expect(hintFor(s)).toContain('Press Move in your actions.');
		expect(hintFor(s)).not.toContain('ringed');
	});
});

describe('the pick', () => {
	test('says two players only at a table of two', () => {
		const s = say('eyrie');
		s.pub = { ...s.pub, seats: 4, phase: { type: 'setup', step: { type: 'pick' } as never } };
		s.legal = [{ type: 'pick', faction: 'marquise' }];
		expect(hintFor(s)).toBe('Tap one to read how it plays.');
	});
});
