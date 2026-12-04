<!--
	Quayside's scenery (`/design?s=art-quayside`): each flat vector piece at its real size beside a
	lot, then both plazas, a block with its garden cells and the harbour as the board draws them.
-->
<script lang="ts">
	import { type Kind } from './Piece.svelte';
	import PlazaScene from './PlazaScene.svelte';
	import Piece from './Piece.svelte';
	import { BOATS, gardenKinds, GARDEN_SCALE } from './scenery.js';

	const KINDS: Kind[] = [
		'tree',
		'pine',
		'bush',
		'flowers',
		'stall',
		'well',
		'crates',
		'barrels',
		'cart',
		'fountain',
		'bench',
		'lamp',
		'boat'
	];
	/** A block like Chapel Hill: lots (paper squares) and garden cells (green). */
	const ROWS = ['-xx-', '-xxx', 'xxxx', 'xxx-', 'xxx-'];
	const gardens = ROWS.flatMap((r, y) =>
		[...r].flatMap((ch, x) => (ch === '-' ? [[x, y] as [number, number]] : []))
	);
	const kinds = gardenKinds(gardens);
</script>

<div class="min-h-dvh bg-surface-2 p-4 text-ink sm:p-8">
	<div class="mx-auto flex max-w-3xl flex-col gap-10">
		<header>
			<h1 class="text-xl font-semibold">Quayside scenery</h1>
			<p class="text-sm text-ink-soft">
				Each piece sized against a lot (the square beside it), then the open ground as the board
				draws it.
			</p>
		</header>

		<section class="flex flex-col gap-3">
			<svg
				viewBox="0 0 12 6"
				class="w-full"
				role="img"
				aria-label="Each piece, beside one lot for scale"
			>
				<rect
					x="0.15"
					y="0.2"
					width="1"
					height="1"
					rx="0.05"
					fill="var(--qs-lot)"
					stroke="var(--qs-lot-edge)"
					stroke-width="0.03"
				/>
				<text x="0.65" y="1.5" text-anchor="middle" font-size="0.2" fill="var(--ink-soft)">
					1 lot
				</text>
				{#each KINDS as k, i (k)}
					{@const cx = 2.2 + (i % 5) * 1.9}
					{@const cy = 1.1 + Math.floor(i / 5) * 1.6}
					<Piece kind={k} x={cx} y={cy} />
					<text x={cx} y={cy + 0.72} text-anchor="middle" font-size="0.2" fill="var(--ink-soft)">
						{k}
					</text>
				{/each}
			</svg>
			<svg
				viewBox="-0.3 -0.3 17 8.2"
				class="w-full"
				role="img"
				aria-label="The open ground as drawn on the board"
			>
				<rect x="-0.3" y="-0.3" width="17" height="8.2" fill="var(--qs-street)" />
				<rect
					x="0"
					y="0"
					width="4.1"
					height="5.1"
					rx="0.1"
					fill="var(--qs-plaza)"
					stroke="var(--qs-kerb)"
					stroke-width="0.05"
				/>
				<PlazaScene index={0} x={0} y={0} w={4.1} h={5.1} />
				<rect
					x="5.1"
					y="0"
					width="4.1"
					height="5.1"
					rx="0.1"
					fill="var(--qs-pavement)"
					stroke="var(--qs-kerb)"
					stroke-width="0.05"
				/>
				{#each ROWS as row, y (y)}
					{#each [...row] as ch, x (x)}
						{#if ch === 'x'}
							<rect
								x={5.2 + x}
								y={0.1 + y}
								width="0.94"
								height="0.94"
								rx="0.05"
								fill="var(--qs-lot)"
								stroke="var(--qs-lot-edge)"
								stroke-width="0.03"
							/>
						{:else}
							{@const k = gardens.findIndex(([gx, gy]) => gx === x && gy === y)}
							<rect
								x={5.23 + x}
								y={0.13 + y}
								width="0.88"
								height="0.88"
								rx="0.12"
								fill="var(--qs-garden)"
							/>
							<Piece kind={kinds[k]} x={5.67 + x} y={0.8 + y} scale={GARDEN_SCALE[kinds[k]]} />
						{/if}
					{/each}
				{/each}
				<rect
					x="10.2"
					y="0"
					width="4.1"
					height="5.1"
					rx="0.1"
					fill="var(--qs-plaza)"
					stroke="var(--qs-kerb)"
					stroke-width="0.05"
				/>
				<PlazaScene index={1} x={10.2} y={0} w={4.1} h={5.1} />
				<rect x="-0.3" y="5.7" width="17" height="2.2" fill="var(--qs-water)" />
				{#each BOATS as { f, k, flip } (f)}
					<Piece kind="boat" x={-0.3 + f * 17} y={6.7} scale={k} {flip} />
				{/each}
			</svg>
		</section>
	</div>
</div>
