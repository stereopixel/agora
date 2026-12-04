import { describe, expect, test } from 'bun:test';
import views from '#lib/design/briarwood-views.json';
import type { Action, PublicView } from '#lib/engine/briarwood.js';
import { actionTiles } from './index.js';
import type { TileInput } from './kit.js';

const all = views as unknown as Record<string, { me: number; public: PublicView; legal: Action[] }>;

function input(key: string, more: Partial<TileInput> = {}) {
	const v = all[key];
	const chosen: Action[] = [];
	const picked: string[] = [];
	const i: TileInput = {
		pub: v.public,
		me: v.me,
		legal: v.legal,
		mode: null,
		draft: null,
		busy: false,
		pick: (m) => picked.push(m),
		choose: (a) => chosen.push(a),
		...more
	};
	return { i, chosen, picked };
}

describe('the action tiles', () => {
	test('every state gives each tile once, with help and a reason when it is greyed', () => {
		for (const key of Object.keys(all)) {
			const tiles = actionTiles(input(key).i);
			expect(new Set(tiles.map((t) => t.id)).size).toBe(tiles.length);
			for (const t of tiles) {
				expect(t.label.length).toBeGreaterThan(2);
				expect(t.help!.length).toBeGreaterThan(5);
				if (t.why !== null) expect(t.why!.length).toBeGreaterThan(3);
			}
		}
	});

	test('the Marquise gets march, battle, recruit, its buildings and overtime', () => {
		const ids = actionTiles(input('marquise').i).map((t) => t.id);
		for (const id of ['march', 'battle', 'recruit', 'build-mill', 'build-lodge', 'overtime'])
			expect(ids).toContain(id);
	});

	test('a mode tile picks its mode and shows as on', () => {
		const { i, picked } = input('marquise', { mode: 'march' });
		const march = actionTiles(i).find((t) => t.id === 'march')!;
		expect(march.on).toBe(true);
		march.onclick!();
		expect(picked).toEqual(['march']);
	});

	test('a one-tap tile hands over its action to be confirmed', () => {
		const { i, chosen } = input('marquise');
		const recruit = actionTiles(i).find((t) => t.id === 'recruit')!;
		expect(recruit.why).toBeNull();
		recruit.onclick!();
		expect(chosen[0].type).toBe('recruit');
	});

	test('nothing is open while the table is busy', () => {
		for (const t of actionTiles(input('marquise', { busy: true }).i))
			expect(t.why).toBe('Wait for the table');
	});
});
