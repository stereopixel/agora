/** Marchwall's looks up close: a finished town, a crossroads village and the followers. */
import { LAYOUTS } from '#lib/engine/marchwall.js';
import type { CloseUps, Pic } from '#lib/skins/closeup.js';
import { tileRender } from './geometry.js';
import { followerHref, landHref, tileHref, UP_OVER } from './px.js';

/** A tile laid at column `x`, row `y`, by its layout's name. */
type Laid = readonly [x: number, y: number, layout: string, rot: number];

/** Six tiles close the town; a priory, a bend and the road out stand round it. */
export const TOWN: readonly Laid[] = [
	...[-1, 0, 1, 2, 3].map((x): Laid => [x, -1, 'road-straight', 0]),
	[-1, 0, 'priory', 0],
	[0, 0, 'town-corner', 2],
	[1, 0, 'town-three', 0],
	[2, 0, 'town-corner', 3],
	[3, 0, 'road-bend', 0],
	[-1, 1, 'road-straight', 0],
	[0, 1, 'town-corner-road-banner', 1],
	[1, 1, 'town-three-road', 3],
	[2, 1, 'town-corner-banner', 3],
	[3, 1, 'road-bend', 3]
];

export const CROSSROADS: readonly Laid[] = [
	[-1, -1, 'priory', 0],
	[0, -1, 'road-bend', 0],
	[1, -1, 'priory-road', 2],
	[-1, 0, 'road-straight', 0],
	[0, 0, 'village-four', 0],
	[1, 0, 'road-bend', 1],
	[-1, 1, 'road-bend', 1],
	[0, 1, 'road-straight', 1],
	[1, 1, 'road-bend', 3]
];

/** As the board draws them: every ground, then what stands, north to south. */
function tiles(root: string, laid: readonly Laid[], hd: boolean): Pic[] {
	const id = (l: Laid) =>
		tileRender(
			LAYOUTS.findIndex((t) => t.id === l[2]),
			l[3]
		);
	return [
		...laid.map((l) => ({
			src: tileHref(root, id(l), false, hd),
			x: l[0] * 100 - 0.25,
			y: l[1] * 100 - 0.25,
			w: 100.5,
			h: 100.5,
			fill: true
		})),
		...laid.map((l) => ({
			src: tileHref(root, id(l), true, hd),
			x: l[0] * 100 - UP_OVER,
			y: l[1] * 100 - 50,
			w: 100 + 2 * UP_OVER,
			h: 150 + UP_OVER,
			fill: true
		}))
	];
}

/** The countryside under a scene, at the size the board shows it. */
const land = (root: string) => ({ src: landHref(root), x: -200, y: -200, w: 800, h: 800 });

export const marchwallCloseUps: CloseUps = (root, hd) => [
	{
		id: 'town',
		label: 'Town',
		says: 'Walls, towers, gates and roofs, where six tiles close a town.',
		view: [-38, -36, 376, 235],
		pics: [land(root), ...tiles(root, TOWN, hd)]
	},
	{
		id: 'crossroads',
		label: 'Crossroads',
		says: 'A village where four roads meet, with its trees and cottages.',
		view: [-70, -30, 240, 150],
		pics: [land(root), ...tiles(root, CROSSROADS, hd)]
	},
	{
		id: 'followers',
		label: 'Followers',
		says: 'A figure for each job: road, field, priory and town.',
		view: [0, 0, 160, 100],
		pics: [
			land(root),
			...(['road', 'field', 'priory', 'town'] as const).map((job, seat) => ({
				src: followerHref(root, seat, job),
				x: 8 + seat * 37,
				y: 14,
				w: 33,
				h: 72
			}))
		]
	}
];
