<!--
	Briarwood's renders (`/design?s=art-briarwood`): every one, the players' pieces in each seat
	colour, so a re-render can be checked at a glance.
-->
<script lang="ts">
	import { RENDERS } from './art.js';
	import Piece from './board/Piece.svelte';

	const ids = Object.keys(RENDERS.index);
	/** The renders the board tints with a player's colour; the rest take the woods'. */
	const SEATED = [
		'warrior-cat',
		'warrior-eagle',
		'warrior-hedgehog',
		'pawn-otter',
		'mill',
		'workshop',
		'lodge',
		'eyrie',
		'den'
	];
	const tintOf = (id: string) =>
		RENDERS.index[id].tint
			? id.startsWith('glade')
				? 'var(--bw-glade)'
				: id.startsWith('grove') || id === 'pine'
					? 'var(--bw-forest)'
					: id === 'timber'
						? 'var(--bw-timber)'
						: id === 'ruin'
							? 'var(--bw-ruin)'
							: 'var(--seat-0)'
			: null;
</script>

<div class="min-h-dvh bg-surface-2 p-4 text-ink sm:p-8">
	<div class="mx-auto flex max-w-4xl flex-col gap-8">
		<header>
			<h1 class="text-xl font-semibold">Briarwood renders</h1>
			<p class="text-sm text-ink-soft">Built by <code>art/briarwood/build.py</code>.</p>
		</header>
		<ul class="grid grid-cols-3 gap-3 sm:grid-cols-6">
			{#each ids as id (id)}
				<li class="flex flex-col items-center rounded-xl p-2" style="background: var(--bw-ground)">
					<svg viewBox="-90 -110 180 180" class="w-full" aria-hidden="true">
						<Piece {id} x={0} y={id.startsWith('glade') ? -20 : 20} tint={tintOf(id)} />
					</svg>
					<span class="rounded bg-surface px-1.5 text-xs">{id}</span>
				</li>
			{/each}
		</ul>
		<section class="flex flex-col gap-2">
			<h2 class="font-semibold">In each seat colour</h2>
			{#each SEATED as id (id)}
				<div
					class="flex items-center gap-2 rounded-xl p-2"
					style="background: var(--bw-glade); color: var(--bw-glade-ink)"
				>
					<span class="w-32 text-xs">{id}</span>
					{#each [0, 1, 2, 3] as seat (seat)}
						<svg viewBox="-45 -70 90 85" class="w-16" aria-hidden="true">
							<Piece {id} x={0} y={0} tint="var(--seat-{seat})" scale={1.2} />
						</svg>
					{/each}
				</div>
			{/each}
		</section>
	</div>
</div>
