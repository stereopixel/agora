<!--
	Cross-game Icon & Tile Standards Audit Board (`/design?s=audit-icons`):
	Renders Emberholm, Briarwood, Taproom, and Driftwake icons side-by-side inside `CostChips`,
	`ActionTile`, and `Stat` so any visual mismatch, cropping, or clipping is caught in one glance.
-->
<script lang="ts">
	import ActionTile from '#lib/design/ActionTile.svelte';
	import CostChips from '#lib/design/CostChips.svelte';
	import Stat from '#lib/design/table/Stat.svelte';
	import type { ActionItem } from '#lib/design/ActionBar.svelte';
	import type { CostToken } from '#lib/design/cost-chips.js';
	import { artRoot } from '#lib/skins/art.js';
	import { paint as ehPaint } from '#lib/games/emberholm/paint.js';
	import { ART as BW_ART } from '#lib/games/briarwood/px.js';
	import { paint as tpPaint } from '#lib/games/taproom/paint.js';
	import { paint as dwPaint } from '#lib/games/driftwake/paint.js';
	import { ART as QS_ART } from '#lib/games/quayside/px.js';
	import { qsPic } from '#lib/games/quayside/symbols.js';
	import { followerHref as mwFollower, tileHref as mwTile } from '#lib/games/marchwall/px.js';

	const ehRoot = artRoot('emberholm');
	const mwRoot = artRoot('marchwall');
	const noop = () => {};

	const sections: {
		game: string;
		tiles: ActionItem[];
		tokens: CostToken[];
		stats: { id: string; label: string; value: number; pic: string }[];
	}[] = [
		{
			game: 'Emberholm',
			tiles: [
				{
					id: 'eh-city',
					label: 'City',
					art: ehPaint.piece(ehRoot, 'city', 0),
					tokens: [
						{
							id: 'grain',
							img: ehPaint.res(ehRoot, 3),
							label: 'grain',
							need: 2,
							have: 2,
							tone: 'var(--eh-grain)'
						},
						{
							id: 'ore',
							img: ehPaint.res(ehRoot, 4),
							label: 'ore',
							need: 3,
							have: 1,
							tone: 'var(--eh-ore)'
						}
					],
					why: 'Need 2 ore',
					onclick: noop
				},
				{
					id: 'eh-dev',
					label: 'Dev card',
					art: ehPaint.card(ehRoot, 'back'),
					tokens: [
						{
							id: 'wool',
							img: ehPaint.res(ehRoot, 2),
							label: 'wool',
							need: 1,
							have: 1,
							tone: 'var(--eh-wool)'
						},
						{
							id: 'grain',
							img: ehPaint.res(ehRoot, 3),
							label: 'grain',
							need: 1,
							have: 1,
							tone: 'var(--eh-grain)'
						},
						{
							id: 'ore',
							img: ehPaint.res(ehRoot, 4),
							label: 'ore',
							need: 1,
							have: 1,
							tone: 'var(--eh-ore)'
						}
					],
					why: null,
					onclick: noop
				}
			],
			tokens: [
				{
					id: 'brick',
					img: ehPaint.res(ehRoot, 1),
					label: 'brick',
					need: 1,
					have: 1,
					tone: 'var(--eh-brick)'
				},
				{
					id: 'lumber',
					img: ehPaint.res(ehRoot, 0),
					label: 'lumber',
					need: 1,
					have: 0,
					tone: 'var(--eh-lumber)'
				}
			],
			stats: [
				{
					id: 'settlement',
					label: 'Settlements',
					value: 2,
					pic: ehPaint.piece(ehRoot, 'settlement', 0)
				},
				{ id: 'city', label: 'Cities', value: 1, pic: ehPaint.piece(ehRoot, 'city', 0) },
				{ id: 'cards', label: 'Resources', value: 5, pic: ehPaint.card(ehRoot, 'back-resource') },
				{ id: 'devs', label: 'Dev cards', value: 3, pic: ehPaint.card(ehRoot, 'back') }
			]
		},
		{
			game: 'Briarwood',
			tiles: [
				{
					id: 'bw-mill',
					label: 'Sawmill',
					art: BW_ART.href('sawmill', 0),
					tokens: [
						{ id: 'timber', img: BW_ART.href('timber'), label: 'timber', need: 2, shape: 'plain' }
					],
					why: null,
					onclick: noop
				},
				{
					id: 'bw-recruit',
					label: 'Recruit',
					art: BW_ART.href('cat', 0),
					note: 'once a turn',
					why: null,
					onclick: noop
				}
			],
			tokens: [
				{ id: 'timber', img: BW_ART.href('timber'), label: 'timber', need: 2, shape: 'plain' },
				{ id: 'bird', img: BW_ART.href('suit-bird'), label: 'Bird card', need: 1, shape: 'plain' }
			],
			stats: [
				{ id: 'cards', label: 'Cards', value: 4, pic: BW_ART.href('card-bird') },
				{ id: 'timber', label: 'Timber', value: 3, pic: BW_ART.href('timber') },
				{ id: 'roosts', label: 'Roosts', value: 2, pic: BW_ART.href('roost', 0) }
			]
		},
		{
			game: 'Taproom',
			tiles: [
				{
					id: 'tp-buy',
					label: 'Buy a card',
					art: tpPaint.card({ kind: 'brewer' }),
					tokens: [
						{
							id: 'thaler',
							img: tpPaint.chip('thaler'),
							label: 'Thalers',
							need: 3,
							have: 4,
							shape: 'plain'
						}
					],
					why: null,
					onclick: noop
				},
				{
					id: 'tp-noble',
					label: 'Recruit Noble',
					art: tpPaint.card({ type: 'noble' }),
					tokens: [
						{
							id: 'beer',
							img: tpPaint.chip('beer'),
							label: 'Beer',
							need: 9,
							have: 5,
							shape: 'plain'
						}
					],
					why: 'Need 4 more Beer',
					onclick: noop
				}
			],
			tokens: [
				{
					id: 'thaler',
					img: tpPaint.chip('thaler'),
					label: 'Thalers',
					need: 3,
					have: 3,
					shape: 'plain'
				},
				{ id: 'beer', img: tpPaint.chip('beer'), label: 'Beer', need: 3, have: 1, shape: 'plain' }
			],
			stats: [
				{ id: 'thalers', label: 'Thalers', value: 6, pic: tpPaint.chip('thaler') },
				{ id: 'beer', label: 'Beer', value: 4, pic: tpPaint.chip('beer') },
				{ id: 'counter', label: 'Counter Guests', value: 2, pic: tpPaint.counterGuest() },
				{ id: 'cards', label: 'Deck', value: 11, pic: tpPaint.cardBack() }
			]
		},
		{
			game: 'Driftwake',
			tiles: [
				{
					id: 'dw-swap',
					label: 'Swap Armory',
					icon: 'swap',
					tokens: [
						{
							id: 'credits',
							img: dwPaint.credits(),
							label: 'Credits',
							need: 1,
							have: 2,
							shape: 'plain'
						}
					],
					why: null,
					onclick: noop
				},
				{
					id: 'dw-solo',
					label: 'Take solo',
					art: dwPaint.leader(),
					note: 'free',
					emphasis: 'primary',
					why: null,
					onclick: noop
				}
			],
			tokens: [
				{
					id: 'credits',
					img: dwPaint.credits(),
					label: 'Credits',
					need: 1,
					have: 1,
					shape: 'plain'
				}
			],
			stats: [
				{ id: 'credits', label: 'Credits', value: 5, pic: dwPaint.credits() },
				{ id: 'objectives', label: 'Objectives', value: 2, pic: dwPaint.objective() },
				{ id: 'hand', label: 'Hand', value: 5, pic: dwPaint.cardBack() }
			]
		},
		{
			game: 'Quayside',
			tiles: [
				{
					id: 'qs-build',
					label: 'Build',
					art: QS_ART.href('tile-bakery', 0),
					emphasis: 'primary',
					why: null,
					onclick: noop
				},
				{
					id: 'qs-trade',
					label: 'Trade',
					icon: 'swap',
					note: 'offer',
					opens: true,
					why: null,
					onclick: noop
				}
			],
			tokens: [],
			stats: [
				{ id: 'lots', label: 'Lots', value: 3, pic: qsPic('lot', 0) },
				{ id: 'shops', label: 'Shops', value: 2, pic: qsPic('shop', 0) }
			]
		},
		{
			game: 'Marchwall',
			tiles: [
				{
					id: 'mw-tile',
					label: 'Place tile',
					art: mwTile(mwRoot, 'tile-priory-0', false, false),
					emphasis: 'primary',
					why: null,
					onclick: noop
				},
				{
					id: 'mw-follower',
					label: 'Follower',
					art: mwFollower(mwRoot, 0),
					why: null,
					onclick: noop
				}
			],
			tokens: [],
			stats: [{ id: 'followers', label: 'Followers', value: 5, pic: mwFollower(mwRoot, 0) }]
		}
	];
</script>

<main class="mx-auto max-w-4xl space-y-6 p-6 text-ink">
	<header>
		<h1 class="text-2xl font-bold">Cross-Game Icon & Tile Standards Audit</h1>
		<p class="mt-1 text-sm text-ink-soft">
			Every game's icons rendered side-by-side across ActionTile, CostChips, and Player/Rival Stats.
		</p>
	</header>

	{#each sections as sec (sec.game)}
		<section class="rounded-2xl border border-line bg-surface p-4">
			<h2 class="mb-3 text-base font-bold">{sec.game}</h2>
			<div class="grid gap-4 md:grid-cols-3">
				<div>
					<p class="mb-1.5 text-xs font-semibold uppercase tracking-wide text-ink-soft">
						ActionTile (Roomy)
					</p>
					<div class="grid grid-cols-2 gap-2">
						{#each sec.tiles as item (item.id)}
							<ActionTile {item} variant="roomy" grid ontap={noop} />
						{/each}
					</div>
				</div>
				<div>
					<p class="mb-1.5 text-xs font-semibold uppercase tracking-wide text-ink-soft">
						CostChips (Plain & Dense)
					</p>
					<div class="flex flex-col gap-3 rounded-xl border border-line bg-bg p-3">
						<CostChips tokens={sec.tokens} />
						<CostChips tokens={sec.tokens} dense />
					</div>
				</div>
				<div>
					<p class="mb-1.5 text-xs font-semibold uppercase tracking-wide text-ink-soft">
						Player / Rival Stats
					</p>
					<div class="flex flex-wrap gap-3 rounded-xl border border-line bg-bg p-3">
						{#each sec.stats as st (st.id)}
							<Stat stat={st} seat={0} size="md" />
						{/each}
					</div>
				</div>
			</div>
		</section>
	{/each}
</main>
