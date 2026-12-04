<!-- The woods under the glades: the ground to every edge, the forests with their trees, the river
and the paths. -->
<script lang="ts">
	import Surroundings from '../Surroundings.svelte';
	import { outline, pathD, riverD } from '../board.logic.js';
	import type { Board } from '../data.js';
	import Piece from './Piece.svelte';

	let {
		board,
		view,
		stage
	}: {
		board: Board;
		view: { x: number; y: number; w: number; h: number };
		/** Whether the woods run to the edges of a stage. */
		stage: boolean;
	} = $props();
</script>

<g aria-hidden="true">
	{#if stage}
		<Surroundings {view} glades={board.glades} rivers={board.rivers} />
	{:else}
		<rect x="-40" y="-40" width="1100" height="1100" rx="28" fill="var(--bw-ground)" />
	{/if}
	{#each board.forests as f (f.index)}
		<path
			d={outline(board, f.index)}
			fill="var(--bw-forest)"
			stroke="var(--bw-forest)"
			stroke-width="24"
			stroke-linejoin="round"
			opacity="0.75"
		/>
	{/each}
	{#each board.rivers as [a, b], k (k)}
		<path
			d={riverD(board, a, b)}
			fill="none"
			stroke="var(--bw-river)"
			stroke-width="30"
			stroke-linecap="round"
		/>
	{/each}
	{#each board.paths as [a, b], k (k)}
		<path
			d={pathD(board, a, b)}
			stroke="var(--bw-forest-2)"
			stroke-width="30"
			stroke-linecap="round"
			opacity="0.6"
		/>
		<path d={pathD(board, a, b)} stroke="var(--bw-path)" stroke-width="20" stroke-linecap="round" />
	{/each}
	{#each board.forests as f (f.index)}
		<Piece
			id={f.index % 2 ? 'grove-b' : 'grove-a'}
			x={f.x}
			y={f.y + 12}
			tint="var(--bw-ground)"
			scale={0.8}
		>
			<g fill="var(--bw-forest-2)">
				{#each [[-22, 6], [0, -10], [22, 6]] as [dx, dy], k (k)}
					<path d="M{dx} {dy - 34}l14 30h-28z" />
				{/each}
			</g>
		</Piece>
	{/each}
</g>
