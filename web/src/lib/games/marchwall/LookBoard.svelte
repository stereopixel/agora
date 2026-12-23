<!--
	The tiles joined on random legal boards, with followers on every spot of one of them: for
	looking at seams, the follower figures and where they stand (`/design?s=art-marchwall`, and
	`&skin=marchwall-steampunk` for another set).
-->
<script lang="ts">
	import Follower from './Follower.svelte';
	import { boardSpot, jobOf, piecesOf } from './geometry.js';
	import { randomBoard } from './lookboard.js';
	import TileArt from './TileArt.svelte';
	import { artOf, artRoot, provideArt } from '#lib/skins/art.js';
	import type { Skins } from '#lib/skins/resolve.js';

	let { skins }: { skins?: Skins } = $props();
	provideArt(() => artRoot('marchwall', artOf(skins?.seen)));

	// in 3/4 view a tile's height covers the one before it: north first
	const northFirst = <T extends { x: number; y: number }>(b: T[]) =>
		b.toSorted((p, q) => p.y - q.y || p.x - q.x);
	const boards = [1, 2, 3].map((seed) => northFirst(randomBoard(seed, 6, 6)));
	const posed = northFirst(randomBoard(4, 4, 4));
</script>

<div class="mx-auto flex max-w-5xl flex-col gap-6 overflow-y-auto p-4">
	<figure>
		<svg viewBox="0 -50 400 450" class="w-full" role="img" aria-label="Followers on every spot">
			{#each posed as p (`${p.x},${p.y}`)}
				<g transform="translate({p.x * 100} {p.y * 100})">
					<TileArt layout={p.tile} rot={p.rot} />
				</g>
			{/each}
			{#each posed as p, i (`${p.x},${p.y}`)}
				{#each piecesOf(p.tile, true) as piece, n (n)}
					{@const at = boardSpot(p, piece)}
					<Follower seat={(i + n) % 5} x={at[0]} y={at[1] + 4} job={jobOf(piece)} />
				{/each}
			{/each}
		</svg>
		<figcaption class="mt-1 text-sm text-ink-soft">
			Every follower spot of sixteen tiles.
		</figcaption>
	</figure>
	{#each boards as board, i (i)}
		<svg viewBox="0 -50 600 650" class="w-full" role="img" aria-label="Random board {i + 1}">
			{#each board as p (`${p.x},${p.y}`)}
				<g transform="translate({p.x * 100} {p.y * 100})">
					<TileArt layout={p.tile} rot={p.rot} />
				</g>
			{/each}
		</svg>
	{/each}
</div>
