<!--
	Quayside's painted art showcase (`/design?s=art-quayside`): the painted canal town, all 12
	trade shop tiles, and the seated lot flags.
-->
<script lang="ts">
	import { MAP, TRADES } from '#lib/engine/quayside.js';
	import PixelSprite from '#lib/games/PixelSprite.svelte';
	import Board from './Board.svelte';
	import { ART, tradeSprite } from './px.js';
	import { QS } from './symbols.js';

	const emptyLots = MAP.lots.map(() => ({ owner: null, shop: null }));
</script>

<div class="min-h-dvh bg-surface-2 p-4 text-ink sm:p-8">
	<div class="mx-auto flex max-w-4xl flex-col gap-8">
		<header>
			<h1 class="text-xl font-semibold">Quayside painted art</h1>
			<p class="text-sm text-ink-soft">
				The painted Dutch canal &amp; harbour city, 12 trade shop tiles, and seated lot flags.
			</p>
		</header>

		<section class="flex flex-col gap-3">
			<h2 class="text-sm font-semibold text-ink-soft">Shop tiles (neutral &amp; seated)</h2>
			<div class="flex flex-wrap gap-3">
				{#each TRADES as t (t.id)}
					<div class="flex flex-col items-center gap-1 rounded-lg bg-surface p-2 shadow-sm">
						<PixelSprite art={ART} id={tradeSprite(t.id)} class="size-12" />
						<span class="text-xs font-medium">{t.name}</span>
					</div>
				{/each}
			</div>
		</section>

		<section class="flex flex-col gap-3">
			<h2 class="text-sm font-semibold text-ink-soft">Lot flags (seats 0–4)</h2>
			<div class="flex flex-wrap gap-3">
				{#each [0, 1, 2, 3, 4] as s (s)}
					<div class="rounded-lg bg-surface p-2 shadow-sm">
						<PixelSprite art={ART} id={QS.of.lot.art} seat={s} class="size-12" />
					</div>
				{/each}
			</div>
		</section>

		<section class="flex flex-col gap-3">
			<h2 class="text-sm font-semibold text-ink-soft">The painted canal town</h2>
			<div class="overflow-hidden rounded-xl shadow-md">
				<Board lots={emptyLots} describe={(i) => `Lot ${i + 1}`} class="w-full" />
			</div>
		</section>
	</div>
</div>
