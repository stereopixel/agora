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
		stage,
		closed = [],
		tunnels = [],
		burrow = false
	}: {
		board: Board;
		view: { x: number; y: number; w: number; h: number };
		/** Whether the woods run to the edges of a stage. */
		stage: boolean;
		/** Paths still closed (the Mountain), as pairs of glades. */
		closed?: [number, number][];
		/** Glades with a tunnel; the Burrow is the glade after the map's. */
		tunnels?: number[];
		burrow?: boolean;
	} = $props();
	const isClosed = (a: number, b: number) =>
		closed.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
	/** The lake: the shore glades' centres drawn in towards their middle, as a soft blob. */
	const shore = $derived.by(() => {
		const pts = board.lake.map((i) => board.glades[i]);
		if (pts.length < 3) return [];
		const cx = pts.reduce((a, p) => a + p.x, 0) / pts.length;
		const cy = pts.reduce((a, p) => a + p.y, 0) / pts.length;
		return pts.map((p) => ({ x: cx + (p.x - cx) * 0.72, y: cy + (p.y - cy) * 0.72 }));
	});
	const lake = $derived.by(() => {
		const pts = board.lake.map((i) => board.glades[i]);
		if (pts.length < 3) return '';
		const cx = pts.reduce((a, p) => a + p.x, 0) / pts.length;
		const cy = pts.reduce((a, p) => a + p.y, 0) / pts.length;
		const ring = pts
			.map((p) => ({ x: cx + (p.x - cx) * 0.72, y: cy + (p.y - cy) * 0.72 }))
			.sort((a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx));
		const mid = (a: { x: number; y: number }, b: { x: number; y: number }) => ({
			x: (a.x + b.x) / 2,
			y: (a.y + b.y) / 2
		});
		const first = mid(ring[ring.length - 1], ring[0]);
		return (
			`M${first.x} ${first.y}` +
			ring
				.map((p, k) => {
					const m = mid(p, ring[(k + 1) % ring.length]);
					return `Q${p.x} ${p.y} ${m.x} ${m.y}`;
				})
				.join('') +
			'Z'
		);
	});
</script>

<g aria-hidden="true">
	{#if stage}
		<Surroundings
			{view}
			glades={board.glades}
			rivers={board.rivers}
			rocky={board.id === 'mountain'}
		/>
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
	{#if lake}
		<path
			d={lake}
			fill="var(--bw-river)"
			stroke="var(--bw-river)"
			stroke-width="40"
			stroke-linejoin="round"
		/>
	{/if}
	{#each shore as p, k (k)}
		<!-- reeds along the water's edge -->
		<Piece id="reeds" x={p.x} y={p.y + 14} tint="var(--bw-path)" scale={1}>
			<g />
		</Piece>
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
		{#if isClosed(a, b)}
			<!-- closed: nothing passes, though it still divides forests -->
			<path
				d={pathD(board, a, b)}
				stroke="var(--bw-forest-2)"
				stroke-width="12"
				stroke-linecap="round"
				stroke-dasharray="3 22"
				opacity="0.8"
			/>
		{:else}
			<path
				d={pathD(board, a, b)}
				stroke="var(--bw-forest-2)"
				stroke-width="30"
				stroke-linecap="round"
				opacity="0.6"
			/>
			<path
				d={pathD(board, a, b)}
				stroke="var(--bw-path)"
				stroke-width="20"
				stroke-linecap="round"
			/>
		{/if}
	{/each}
	{#each closed as [a, b] (`${a}-${b}`)}
		<!-- a fall of stones where the closed path was -->
		<Piece
			id="rubble"
			x={(board.glades[a].x + board.glades[b].x) / 2}
			y={(board.glades[a].y + board.glades[b].y) / 2 + 10}
			tint="var(--bw-ruin)"
			scale={0.9}
		>
			<g />
		</Piece>
	{/each}
	{#if burrow}
		{#each tunnels as t (t)}
			<path
				d="M{board.glades[t].x} {board.glades[t].y}L{board.glades[board.glades.length - 1].x} {board
					.glades[board.glades.length - 1].y}"
				stroke="var(--bw-forest-2)"
				stroke-width="14"
				stroke-linecap="round"
				stroke-dasharray="2 18"
				opacity="0.85"
			/>
		{/each}
	{/if}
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
