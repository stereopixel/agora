import { describe, expect, test } from 'bun:test';
import views from '#lib/design/briarwood-views.json';
import type { PublicView } from '#lib/engine/briarwood.js';
import { matFor } from '../mat.js';
import { seatPanel } from './panel.js';

const pub = (views as unknown as Record<string, { public: PublicView }>).marquise.public;

describe('a seat panel’s numbers', () => {
	test('cards in hand first, then the faction’s counts; tracks and draws left out', () => {
		const seat = pub.players.findIndex((p) => p.faction === 'marquise');
		const { stats } = seatPanel(matFor(pub, seat));
		expect(stats[0].label).toMatch(/^cards?$/);
		expect(stats[0].value).toBe(pub.players[seat].hand);
		const labels = stats.map((s) => s.label);
		expect(labels).toContain('warriors');
		expect(labels).toContain('timber');
		for (const gone of ['mill', 'workshop', 'lodge', 'draws']) expect(labels).not.toContain(gone);
		expect(stats.find((s) => s.label === 'warriors')!.of).toBe(25);
	});
});
