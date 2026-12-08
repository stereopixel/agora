import { describe, expect, test } from 'bun:test';
import views from '#lib/design/briarwood-views.json';
import type { PublicView } from '#lib/engine/briarwood.js';
import { RULES } from './data.js';
import {
	actionHelp,
	badgeHelp,
	cardHelp,
	gladeFacts,
	itemHelp,
	questHelp,
	standingHelp,
	unrestSpaceHelp,
	worksSpaceHelp
} from './explain.js';

const pub = (views as unknown as Record<string, { public: PublicView }>).marquise.public;
const NAMES = ['Rita', 'Ada'];
const name = (s: number) => NAMES[s];

describe('explaining the table', () => {
	test('a glade says its suit, who rules it and what is there', () => {
		const text = gladeFacts(pub, 0, name).join(' ');
		expect(text).toContain('Fox');
		expect(text).toContain('Ruled by');
		expect(text).toContain('Dam');
		expect(text).toContain('Mill');
		expect(text).toContain('Paths to glades');
	});

	test('a glade never repeats an empty line', () => {
		for (let g = 0; g < pub.glades.length; g++) {
			const lines = gladeFacts(pub, g, name);
			expect(lines.every((l) => l.length > 0)).toBe(true);
			expect(new Set(lines).size).toBe(lines.length);
		}
	});

	test('every action has words for what it does', () => {
		for (const id of ['march', 'battle', 'recruit', 'build-mill', 'col-move', 'uprise', 'travel'])
			expect(actionHelp(id).length).toBeGreaterThan(20);
	});

	test('a card says its suit, cost and effect', () => {
		const text = cardHelp(0);
		expect(text).toMatch(/card/);
		expect(text.length).toBeGreaterThan(30);
	});

	test('a persistent card’s badge explains it', () => {
		expect(badgeHelp('Pathfinders')).toContain('ambush');
	});

	test('a track space says whether it is built, next or later, and its price', () => {
		expect(worksSpaceHelp('mill', 0, 1)).toStartWith('Built');
		expect(worksSpaceHelp('mill', 1, 1)).toMatch(/^Your next mill costs 1 timber and scores/);
		expect(worksSpaceHelp('lodge', 5, 1)).toStartWith('A later lodge');
		expect(unrestSpaceHelp(0, 0)).toStartWith('The next unrest takes');
	});

	test('an item says how it stands and what it is for', () => {
		expect(itemHelp({ item: 'torch', up: false, damaged: false, ruin: false })).toContain(
			'exhausted'
		);
		expect(itemHelp({ item: 'sword', up: true, damaged: true, ruin: false })).toContain('Repair');
	});

	test('a relationship says what moves it, and a quest what it takes', () => {
		expect(standingHelp('friendlyTwo', 1)).toContain('2 more Aids');
		expect(standingHelp('hostile', 0)).toContain('boots');
		expect(questHelp(RULES.quests[0].id)).toContain('quest done');
	});
});
