import { expect, test } from 'bun:test';
import views from '#lib/design/marchwall-views.json' with { type: 'json' };
import type { PublicView } from '#lib/engine/marchwall.js';
import { townsBeside } from './closing.js';
import { placeTags } from './tag-spots.js';

const now = views.finished.public as unknown as PublicView;
const fields = now.features.filter((f) => f.kind === 'field');

test('no number covers another, however small the map', () => {
	const towns = fields.flatMap((f) => townsBeside(now, f.members));
	expect(towns.length).toBeGreaterThan(8);
	for (const z of [0.22, 0.35, 0.5, 1]) {
		const w = 30 / z;
		const h = 21 / z;
		const at = placeTags(
			now.board,
			towns.map((f) => ({ members: f.members, w })),
			h
		);
		for (const [i, a] of at.entries())
			for (const b of at.slice(i + 1))
				expect(Math.abs(a[0] - b[0]) >= w || Math.abs(a[1] - b[1]) >= h).toBe(true);
	}
});

test('with room, a number stands on its own feature', () => {
	const f = now.features.find((x) => x.kind === 'town')!;
	const [[x, y]] = placeTags(now.board, [{ members: f.members, w: 30 }], 20);
	const cells = f.members.map((m) => now.board[m.tile]);
	expect(cells.some((c) => c.x === Math.floor(x / 100) && c.y === Math.floor(y / 100))).toBe(true);
});
