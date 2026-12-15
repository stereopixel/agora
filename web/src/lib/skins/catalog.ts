/**
 * Skins as data: each is a set of CSS custom properties for one slot of one game. The first
 * skin of a slot is its default and sets nothing (the theme's own tokens show), so a skin can
 * never do less than the default does.
 *
 * - A **seat** slot is each player's own (card backs, piece finish), set on that seat's things.
 * - A **room** slot dresses the whole table (felt, board), and shows the table creator's
 *   (seat 0's) choice to everyone.
 *
 * A paid skin is sold on its own (its id is the item) and in a pack (the pack id is the item);
 * prices come from the store's catalog (`/api/catalog`), never from the build. Who may show
 * what is decided in `resolve.ts`. This file is the one place hex lives outside `app.css`.
 */
import type { GameId } from '#lib/engine/index.js';

export type Scope = 'seat' | 'room';

export interface SlotDef {
	id: string;
	scope: Scope;
	/** Plural, for tabs and pickers ("Card backs"). */
	label: string;
	/** What the slot changes, for the picker. */
	hint: string;
}

/** A colour for light and dark themes (one string: both). */
export type Tone = string | readonly [light: string, dark: string];

export interface Skin {
	id: string;
	game: GameId;
	slot: string;
	name: string;
	/** Free skins are anyone's; others need the skin or one of its packs. */
	free: boolean;
	/** CSS custom properties the skin sets. */
	vars: Record<string, Tone>;
	/**
	 * A room skin's painted art set: the folder under `/art/<game>/` its table loads
	 * (`skins/art.ts`), built by the art kit as one skin (`just art-<game> <art>`).
	 */
	art?: string;
	/** A room skin's table theme (`design/themes.ts` id): its panels and rulebook page. */
	theme?: string;
}

export interface Pack {
	id: string;
	game: GameId;
	name: string;
	blurb: string;
	skins: string[];
}

export const SLOTS: Record<GameId, SlotDef[]> = {
	hearts: [
		{ id: 'cardBack', scope: 'seat', label: 'Card backs', hint: 'The backs of your hand' },
		{ id: 'table', scope: 'room', label: 'Tables', hint: 'The felt everyone plays on' }
	],
	quayside: [
		{ id: 'marker', scope: 'seat', label: 'Markers', hint: 'The rim of your lot markers' },
		{ id: 'board', scope: 'room', label: 'Boards', hint: 'The city everyone plays in' }
	],
	emberholm: [
		{ id: 'piece', scope: 'seat', label: 'Pieces', hint: 'The edge of your settlements and roads' },
		{ id: 'board', scope: 'room', label: 'Islands', hint: 'The sea everyone plays on' }
	],
	dustreach: [
		{ id: 'marker', scope: 'seat', label: 'Markers', hint: 'The rim of your Port and farms' },
		{ id: 'board', scope: 'room', label: 'Continents', hint: 'The land everyone plays on' }
	],
	briarwood: [
		{ id: 'piece', scope: 'seat', label: 'Pieces', hint: 'The rim of your warriors and buildings' },
		{ id: 'board', scope: 'room', label: 'Woods', hint: 'The forest everyone fights over' }
	],
	driftwake: [
		{ id: 'cardBack', scope: 'seat', label: 'Card backs', hint: 'The backs of your deck' },
		{ id: 'board', scope: 'room', label: 'Skies', hint: 'The drift everyone flies' }
	],
	marchwall: [
		{ id: 'style', scope: 'room', label: 'Styles', hint: 'The art and table everyone plays with' }
	],
	taproom: []
};

/** The custom properties each slot may set; anything else in a skin is ignored. */
export const SLOT_VARS: Record<GameId, Record<string, readonly string[]>> = {
	hearts: { cardBack: ['--back-a', '--back-b'], table: ['--table', '--table-2'] },
	quayside: {
		marker: ['--piece-rim'],
		board: [
			'--qs-street',
			'--qs-pavement',
			'--qs-plaza',
			'--qs-garden',
			'--qs-garden-2',
			'--qs-water',
			'--qs-water-2'
		]
	},
	emberholm: {
		piece: ['--piece-rim'],
		board: ['--eh-sea', '--eh-sea-2', '--eh-surf', '--eh-shore']
	},
	dustreach: {
		marker: ['--piece-rim'],
		board: [
			'--dr-waste',
			'--dr-waste-2',
			'--dr-waste-3',
			'--dr-coastal',
			'--dr-outback',
			'--dr-hills'
		]
	},
	briarwood: {
		piece: ['--piece-rim'],
		board: [
			'--bw-ground',
			'--bw-ground-2',
			'--bw-forest',
			'--bw-forest-2',
			'--bw-path',
			'--bw-river'
		]
	},
	driftwake: {
		cardBack: ['--back-a', '--back-b'],
		board: ['--dw-space', '--dw-space-2', '--dw-panel']
	},
	marchwall: { style: [] },
	taproom: {}
};

const skin = (
	game: GameId,
	slot: string,
	id: string,
	name: string,
	free: boolean,
	vars: Record<string, Tone> = {},
	look: Pick<Skin, 'art' | 'theme'> = {}
): Skin => ({ id: `${game}-${id}`, game, slot, name, free, vars, ...look });

export const SKINS: Skin[] = [
	// Hearts: card backs (each player's own).
	skin('hearts', 'cardBack', 'back-iris', 'Iris', true),
	skin('hearts', 'cardBack', 'back-graphite', 'Graphite', true, {
		'--back-a': '#4a505b',
		'--back-b': '#1d2026'
	}),
	skin('hearts', 'cardBack', 'back-marigold', 'Marigold', true, {
		'--back-a': '#e3a21a',
		'--back-b': '#9c6608'
	}),
	skin('hearts', 'cardBack', 'back-moss', 'Moss', true, {
		'--back-a': '#557f36',
		'--back-b': '#2d4a1b'
	}),
	skin('hearts', 'cardBack', 'back-plum', 'Plum', true, {
		'--back-a': '#7d4a9e',
		'--back-b': '#45255c'
	}),
	skin('hearts', 'cardBack', 'back-ember', 'Ember', false, {
		'--back-a': '#d4552f',
		'--back-b': '#8a2a14'
	}),
	skin('hearts', 'cardBack', 'back-lagoon', 'Lagoon', false, {
		'--back-a': '#1b9a8f',
		'--back-b': '#0d5550'
	}),
	// Hearts: tables (the creator's).
	skin('hearts', 'table', 'table-slate', 'Slate', true),
	skin('hearts', 'table', 'table-midnight', 'Midnight', true, {
		'--table': '#1f2b4a',
		'--table-2': '#111829'
	}),
	skin('hearts', 'table', 'table-teal', 'Deep teal', true, {
		'--table': '#1d4b52',
		'--table-2': '#0f2c31'
	}),
	skin('hearts', 'table', 'table-oak', 'Oak', true, {
		'--table': '#5b3d27',
		'--table-2': '#38240f'
	}),
	skin('hearts', 'table', 'table-velvet', 'Velvet', true, {
		'--table': '#3f2a50',
		'--table-2': '#22172d'
	}),
	skin('hearts', 'table', 'table-claret', 'Claret', false, {
		'--table': '#5a1f2a',
		'--table-2': '#341016'
	}),
	skin('hearts', 'table', 'table-felt', 'Club felt', false, {
		'--table': '#22553b',
		'--table-2': '#143522'
	}),

	// Quayside: marker rims (each player's own).
	skin('quayside', 'marker', 'rim-paper', 'Paper', true),
	skin('quayside', 'marker', 'rim-brass', 'Brass', true, { '--piece-rim': '#c9a24a' }),
	skin('quayside', 'marker', 'rim-ink', 'Ink', true, { '--piece-rim': '#1d1813' }),
	skin('quayside', 'marker', 'rim-rose', 'Rose', true, { '--piece-rim': '#eba3b6' }),
	skin('quayside', 'marker', 'rim-mint', 'Mint', true, { '--piece-rim': '#9fd8c0' }),
	skin('quayside', 'marker', 'rim-copper', 'Copper', false, { '--piece-rim': '#c06a3c' }),
	skin('quayside', 'marker', 'rim-frost', 'Frost', false, { '--piece-rim': '#bcd7e6' }),
	// Quayside: boards (the creator's).
	skin('quayside', 'board', 'board-printed', 'Printed', true),
	skin('quayside', 'board', 'board-sandstone', 'Sandstone', true, {
		'--qs-street': ['#b39f80', '#8f7f66'],
		'--qs-pavement': ['#dccaa8', '#bfae8f'],
		'--qs-plaza': ['#e9dcc2', '#cdbd9f']
	}),
	skin('quayside', 'board', 'board-terracotta', 'Terracotta', true, {
		'--qs-street': ['#b07a5c', '#94654c'],
		'--qs-pavement': ['#e3b99c', '#c79e82'],
		'--qs-plaza': ['#efcfb6', '#d4b195'],
		'--qs-garden': ['#a9b97f', '#8e9d66'],
		'--qs-garden-2': ['#6f8445', '#566a33']
	}),
	skin('quayside', 'board', 'board-spring', 'Spring', true, {
		'--qs-street': ['#9aa58c', '#848f77'],
		'--qs-pavement': ['#d6dcc5', '#b9c0a8'],
		'--qs-plaza': ['#e7ead8', '#cdd1bc'],
		'--qs-water': ['#2f7a72', '#1d524c'],
		'--qs-water-2': ['#66aaa1', '#45857c'],
		'--qs-garden': ['#9ccf7c', '#7eb05f'],
		'--qs-garden-2': ['#5c9a3e', '#467c2d']
	}),
	skin('quayside', 'board', 'board-lantern', 'Lantern quay', false, {
		'--qs-street': ['#8f7a63', '#7d6a55'],
		'--qs-pavement': ['#d8bf98', '#b89d78'],
		'--qs-plaza': ['#e8d2ab', '#cbb08a'],
		'--qs-water': ['#3a4f6b', '#26364d'],
		'--qs-water-2': ['#6a7f9c', '#4b5f7c'],
		'--qs-garden': ['#b7b277', '#9a955e'],
		'--qs-garden-2': ['#7f7a45', '#666233']
	}),
	skin('quayside', 'board', 'board-winter', 'Winter harbour', false, {
		'--qs-street': ['#9aa5ad', '#87939b'],
		'--qs-pavement': ['#d3dade', '#b6c0c6'],
		'--qs-plaza': ['#e6ebee', '#ccd4d9'],
		'--qs-water': ['#2a5a78', '#1b4058'],
		'--qs-water-2': ['#6d98b3', '#4b7590'],
		'--qs-garden': ['#c9d6cf', '#a9b8b0'],
		'--qs-garden-2': ['#8aa197', '#6e857b']
	}),

	// Emberholm: piece edges (each player's own).
	skin('emberholm', 'piece', 'edge-bone', 'Bone', true),
	skin('emberholm', 'piece', 'edge-driftwood', 'Driftwood', true, { '--piece-rim': '#8a6a48' }),
	skin('emberholm', 'piece', 'edge-copper', 'Copper', true, { '--piece-rim': '#b0643a' }),
	skin('emberholm', 'piece', 'edge-sky', 'Sky', true, { '--piece-rim': '#9cc7e8' }),
	skin('emberholm', 'piece', 'edge-coral', 'Coral', true, { '--piece-rim': '#f08c78' }),
	skin('emberholm', 'piece', 'edge-obsidian', 'Obsidian', false, { '--piece-rim': '#1a1716' }),
	skin('emberholm', 'piece', 'edge-gilt', 'Gilt', false, { '--piece-rim': '#e0b53e' }),
	// Emberholm: islands (the creator's).
	skin('emberholm', 'board', 'sea-open', 'Open sea', true),
	skin('emberholm', 'board', 'sea-shallows', 'Shallows', true, {
		'--eh-sea': ['#2f8a93', '#1b5a61'],
		'--eh-sea-2': ['#1f6a73', '#103d43'],
		'--eh-surf': ['#d6eeea', '#7fb8b4']
	}),
	skin('emberholm', 'board', 'sea-dusk', 'Dusk', true, {
		'--eh-sea': ['#4a3f74', '#2c2550'],
		'--eh-sea-2': ['#342b58', '#1c1736'],
		'--eh-surf': ['#e2dbf3', '#9a8fc2']
	}),
	skin('emberholm', 'board', 'sea-glacier', 'Glacier', true, {
		'--eh-sea': ['#4f8fb0', '#2c6584'],
		'--eh-sea-2': ['#3a7596', '#1b4a63'],
		'--eh-surf': ['#f1f8fb', '#b9d8e6'],
		'--eh-shore': ['#e8eef0', '#c3ced2']
	}),
	skin('emberholm', 'board', 'sea-ashfall', 'Ashfall', false, {
		'--eh-sea': ['#3d4a4c', '#232b2d'],
		'--eh-sea-2': ['#2a3436', '#161c1e'],
		'--eh-surf': ['#c9cbc6', '#7c827f'],
		'--eh-shore': ['#bdb3a2', '#9a907f']
	}),
	skin('emberholm', 'board', 'sea-midsummer', 'Midsummer', false, {
		'--eh-sea': ['#2a6fa0', '#18466a'],
		'--eh-sea-2': ['#1c5280', '#0f2f4a'],
		'--eh-surf': ['#d9ecf6', '#86b3cf'],
		'--eh-shore': ['#ecdcab', '#c4b384']
	}),
	// Dustreach: markers (each player's own) and continents (the room's).
	skin('dustreach', 'marker', 'rim-bone', 'Bone', true),
	skin('dustreach', 'marker', 'rim-copper', 'Copper', true, { '--piece-rim': '#b0643a' }),
	skin('dustreach', 'board', 'land-red', 'Red centre', true),
	skin('dustreach', 'board', 'land-dusk', 'Dusk', true, {
		'--dr-waste': ['#6d4a36', '#3b2a22'],
		'--dr-waste-2': ['#62402e', '#33241d'],
		'--dr-waste-3': ['#785238', '#40302a'],
		'--dr-coastal': ['#cdbf9c', '#8c8268'],
		'--dr-outback': ['#b05f43', '#7c4331'],
		'--dr-hills': ['#7d7360', '#585143']
	}),
	// Briarwood: piece rims (each player's own) and the woods (the room's).
	skin('briarwood', 'piece', 'rim-birch', 'Birch', true),
	skin('briarwood', 'piece', 'rim-bark', 'Bark', true, { '--piece-rim': '#3a2a1c' }),
	skin('briarwood', 'board', 'woods-summer', 'Summer', true),
	skin('briarwood', 'board', 'woods-winter', 'Winter', true, {
		'--bw-ground': ['#9fb0b0', '#5d6b6c'],
		'--bw-ground-2': ['#8e9fa0', '#4f5c5d'],
		'--bw-forest': ['#4d6b5c', '#2e4339'],
		'--bw-forest-2': ['#3c574a', '#22332b'],
		'--bw-path': ['#eef1ee', '#b8bdb8'],
		'--bw-river': ['#7fb3cf', '#4f84a0']
	}),
	// Driftwake: card backs (each player's own) and the sky (the room's).
	skin('driftwake', 'cardBack', 'back-hull', 'Hull plate', true),
	skin('driftwake', 'cardBack', 'back-ember', 'Ember', true, {
		'--back-a': '#7a2f22',
		'--back-b': '#a5492f'
	}),
	skin('driftwake', 'board', 'sky-deep', 'Deep drift', true),
	skin('driftwake', 'board', 'sky-nebula', 'Nebula', true, {
		'--dw-space': '#1b1030',
		'--dw-space-2': '#2c1a4a',
		'--dw-panel': '#33224f'
	}),
	// Marchwall: the landscape the tiles lie on (the room's).
	skin('marchwall', 'style', 'storybook', 'Storybook', true, {}, { art: 'storybook' }),
	skin('marchwall', 'style', 'lowpoly', 'Low poly', false, {}, { art: 'lowpoly', theme: 'facet' }),
	skin(
		'marchwall',
		'style',
		'steampunk',
		'Steampunk',
		false,
		{},
		{ art: 'steampunk', theme: 'brass' }
	)
];

export const PACKS: Pack[] = [
	{
		id: 'hearts-pack-hearth',
		game: 'hearts',
		name: 'Hearth',
		blurb: 'Ember backs on a claret table.',
		skins: ['hearts-back-ember', 'hearts-table-claret']
	},
	{
		id: 'hearts-pack-club',
		game: 'hearts',
		name: 'Club',
		blurb: 'Lagoon backs on green club felt.',
		skins: ['hearts-back-lagoon', 'hearts-table-felt']
	},
	{
		id: 'quayside-pack-lantern',
		game: 'quayside',
		name: 'Lantern quay',
		blurb: 'An evening city with copper-rimmed markers.',
		skins: ['quayside-rim-copper', 'quayside-board-lantern']
	},
	{
		id: 'quayside-pack-winter',
		game: 'quayside',
		name: 'Winter harbour',
		blurb: 'A frosted city with frost-rimmed markers.',
		skins: ['quayside-rim-frost', 'quayside-board-winter']
	},
	{
		id: 'emberholm-pack-ashfall',
		game: 'emberholm',
		name: 'Ashfall',
		blurb: 'A grey volcanic sea with obsidian-edged pieces.',
		skins: ['emberholm-edge-obsidian', 'emberholm-sea-ashfall']
	},
	{
		id: 'emberholm-pack-midsummer',
		game: 'emberholm',
		name: 'Midsummer',
		blurb: 'A bright summer sea with gilt-edged pieces.',
		skins: ['emberholm-edge-gilt', 'emberholm-sea-midsummer']
	}
];

const byId = new Map(SKINS.map((s) => [s.id, s]));
const packIndex = new Map(PACKS.map((p) => [p.id, p]));

export const skinById = (id: string): Skin | undefined => byId.get(id);

/** A slot's skins, default first. */
export const skinsFor = (game: GameId, slot: string) =>
	SKINS.filter((s) => s.game === game && s.slot === slot);

/** A slot's default skin (sets nothing). */
export const defaultSkin = (game: GameId, slot: string): Skin => skinsFor(game, slot)[0]!;

/** The packs that contain a skin. */
export const packsOf = (skinId: string) => PACKS.filter((p) => p.skins.includes(skinId));

/** Whether `items` hold a skin: its own id, or a pack that has it. */
export const held = (skinId: string, items: readonly string[]): boolean =>
	items.includes(skinId) || packsOf(skinId).some((p) => items.includes(p.id));

/** Every item id this build sells: paid skins and packs. */
export const ITEMS: string[] = [
	...SKINS.filter((s) => !s.free).map((s) => s.id),
	...PACKS.map((p) => p.id)
];

const tone = (t: Tone) => (typeof t === 'string' ? t : `light-dark(${t[0]}, ${t[1]})`);

/** The inline style that applies these skins (only the properties each slot allows). */
export function skinStyle(...skins: (Skin | undefined)[]): string {
	return skins
		.flatMap((s) => {
			if (!s) return [];
			const allowed = SLOT_VARS[s.game][s.slot] ?? [];
			return Object.entries(s.vars).filter(([k]) => allowed.includes(k));
		})
		.map(([k, v]) => `${k}: ${tone(v)}`)
		.join('; ');
}

export const price = (cents: number, currency = 'eur') =>
	cents === 0
		? 'Free'
		: new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(cents / 100);

/** An item's display name (a skin, or "<pack> pack"), or its id for one this build doesn't know. */
export function itemName(id: string): string {
	const s = byId.get(id);
	if (s) return s.name;
	const p = packIndex.get(id);
	return p ? `${p.name} pack` : id;
}
