/**
 * Hedgerow's symbols (`#lib/design/symbols.ts`): the one drawing of each thing. Foods, the egg and
 * nests are painted (`Sign.svelte` shows the painting); the rest is drawn here.
 */
import { symbolSet, type GameSymbol } from '#lib/design/symbols.js';
import type { Food, Habitat, Nest } from '#lib/engine/hedgerow.js';
import { paint } from './paint.js';

const line = (name: GameSymbol['name'], d: string, art?: string): GameSymbol => ({
	name,
	glyph: { viewBox: '0 0 24 24', d },
	art
});
const solid = (name: GameSymbol['name'], d: string): GameSymbol => ({
	name,
	glyph: { viewBox: '0 0 24 24', fill: true, d }
});

export const HS = symbolSet({
	of: {
		grub: line(['grub', 'grubs'], 'M4 15a4 4 0 0 1 8 0 4 4 0 0 1 8 0M7 11V8M17 11V8', 'grub'),
		seed: line(['seed', 'seeds'], 'M12 21V9M12 13l-4-3M12 13l4-3M12 9l-3-4M12 9l3-4', 'seed'),
		berry: line(
			['berry', 'berries'],
			'M8 11a4 4 0 1 0 .1 0zM16 13a4 4 0 1 0 .1 0zM8 11q3-7 9-7M16 13q0-6 1-9',
			'berry'
		),
		fish: line(['fish', 'fish'], 'M3 12q6-7 12 0 3-3 6-4v8q-3-1-6-4-6 7-12 0zM7 11v.1', 'fish'),
		vole: line(
			['vole', 'voles'],
			'M4 16q0-8 8-8 6 0 6 6v2zM18 16q4 0 3-5M7 8a2 2 0 1 1 3-2',
			'vole'
		),
		egg: line(
			['egg', 'eggs'],
			'M12 3c4 0 6.500 6 6.500 10.500a6.500 7 0 0 1-13 0C5.500 9 8 3 12 3z',
			'egg'
		),
		die: line(
			['die from the birdfeeder', 'dice from the birdfeeder'],
			'M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM9 9v.1M15 9v.1M12 12v.1M9 15v.1M15 15v.1'
		),
		card: line(
			['bird card', 'bird cards'],
			'M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM9 14q0-5 5-5l2 1-2 1q0 4-5 3z'
		),
		study: line(
			['field study', 'field studies'],
			'M6 3h11a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6zM6 3v18M9 8h6M9 12h6M9 16h3'
		),
		point: solid(
			['point', 'points'],
			'M20 3C10 4 5 9 5 16l-2 4 1.500 1L7 17c7 0 12-5 13-14zM8 15l7-7'
		),
		span: line(['wingspan', 'wingspans'], 'M2 12q5-7 10-1 5-6 10 1M2 17h20M2 15v4M22 15v4'),
		tuck: line(['tucked card', 'tucked cards'], 'M4 13h16v7H4zM7 13V5h10v8M12 6v5M10 9l2 2 2-2'),
		turn: line(['turn', 'turns'], 'M12 4a8 8 0 1 1-7.500 5.200M4 4v5h5M12 8v4l3 2'),
		copse: solid(['the Copse', 'the Copse'], 'M12 2l6 8h-3l5 7h-7v5h-2v-5H4l5-7H6z'),
		meadow: line(
			['the Meadow', 'the Meadow'],
			'M4 21q1-8-1-12M9 21q0-9 2-14M14 21q0-8-1-11M20 21q-1-9 1-14M2 21h20'
		),
		mere: line(
			['the Mere', 'the Mere'],
			'M2 8q2.500-3 5 0t5 0 5 0 5 0M2 13q2.500-3 5 0t5 0 5 0 5 0M2 18q2.500-3 5 0t5 0 5 0 5 0'
		),
		'nest-ground': line(
			['ground nest', 'ground nests'],
			'M3 14q9 7 18 0M8 14a2 3 0 1 1 4 0M12 14a2 3 0 1 1 4 0',
			'nest-ground'
		),
		'nest-tussock': line(
			['tussock nest', 'tussock nests'],
			'M6 11h12q-1 7-6 7t-6-7zM4 21q1-9-1-17M20 21q-1-9 1-17',
			'nest-tussock'
		),
		'nest-branch': line(
			['branch nest', 'branch nests'],
			'M5 9h14q-2 6-7 6T5 9zM12 15v6M7 9L4 5M17 9l3-4',
			'nest-branch'
		),
		'nest-hole': line(
			['nest hole', 'nest holes'],
			'M7 3v18M17 3v18M12 7a3 3.500 0 1 0 .1 0z',
			'nest-hole'
		),
		'nest-odd': line(
			['odd nest', 'odd nests'],
			'M12 4a8 8 0 1 0 .1 0zM14 11a2.500 2.500 0 1 0 .1 0z',
			'nest-odd'
		)
	}
});

export type Sign = keyof (typeof HS)['of'];

/** The painting of a sign, when it has one. */
export function painted(sign: Sign, root?: string): string | null {
	if (sign === 'egg') return paint.token('egg', root);
	if (sign.startsWith('nest-')) return paint.nest(sign.slice(5) as Exclude<Nest, 'none'>, root);
	return HS.of[sign].art ? paint.token(sign as Food, root) : null;
}
export const signName = (sign: Sign, n = 1) => HS.of[sign].name[n === 1 ? 0 : 1];
/** A habitat's ink and ground (`app.css`). */
export const hue = (h: Habitat, kind: 'ink' | 'ground' = 'ink') =>
	`var(--hg-${h}${kind === 'ground' ? '-ground' : ''})`;
