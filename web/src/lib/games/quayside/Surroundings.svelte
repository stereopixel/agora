<!--
	The town around the playable one, so the board is the whole stage: the same street grid carried
	out to every edge, quiet blocks of rooftops, gardens and squares (`scenery.ts`), and the
	harbour running on along the bottom. Toned down, unnumbered and never a target, so the lots
	stand out. Drawn inside the board's SVG, in the landscape board's units; `portrait` transposes.
-->
<script lang="ts">
	import Piece, { type Kind } from './Piece.svelte';
	import { roofsOf, surroundings, type Interval } from './scenery.js';

	type Rect = { x: number; y: number; w: number; h: number };
	interface Props {
		town: { cols: Interval[]; rows: Interval[] };
		/** What is on show, as drawn. */
		view: Rect;
		/** The town's own frame, as drawn: its water is its own. */
		frame: Rect;
		/** Where the harbour starts, if the board has one. */
		quay: number | null;
		gap: number;
		portrait: boolean;
	}
	let { town, view, frame, quay, gap, portrait }: Props = $props();
	const turn = (r: Rect): Rect => (portrait ? { x: r.y, y: r.x, w: r.h, h: r.w } : r);
	/** The view in the landscape board's units. */
	const seen = $derived(turn(view));
	const own = $derived(turn(frame));
	const cells = $derived(surroundings(town, seen, quay, gap));
	const GREEN: Kind[] = ['tree', 'pine', 'tree', 'bush'];
	const YARD: Kind[] = ['stall', 'crates', 'barrels', 'well', 'cart', 'bench'];
	/** Pieces spread over a block, about one to a lot and a half. */
	function spread(c: Rect & { seed: number }, kinds: Kind[], step: number) {
		const cols = Math.max(1, Math.floor(c.w / step));
		const rows = Math.max(1, Math.floor(c.h / step));
		return Array.from({ length: cols * rows }, (_, i) => ({
			kind: kinds[(c.seed + i * 3 + Math.floor(i / cols)) % kinds.length],
			x: c.x + ((i % cols) + 0.5 + (((c.seed + i) % 3) - 1) * 0.12) * (c.w / cols),
			y: c.y + (Math.floor(i / cols) + 0.55) * (c.h / rows)
		}));
	}
	const at = (x: number, y: number) => (portrait ? { x: y, y: x } : { x, y });
	const ROOFS = ['var(--qs-stone-2)', 'var(--qs-wood)', 'var(--qs-kerb)'];

	/** The harbour beyond the town's own, right across the view. */
	const water = $derived(
		quay === null ? null : { x: seen.x, y: quay, w: seen.w, h: seen.y + seen.h - quay }
	);
	const ripples = $derived.by(() => {
		if (!water) return [];
		const out: { x: number; y: number }[] = [];
		for (let row = 0; 0.45 + row * 0.7 < water.h; row++)
			for (let x = water.x + (row % 2) * 1.3; x < water.x + water.w; x += 2.7)
				out.push({ x, y: water.y + 0.45 + row * 0.7 });
		return out.filter((r) => r.x + 1 < own.x || r.x > own.x + own.w || r.y > own.y + own.h);
	});
</script>

<g aria-hidden="true" pointer-events="none">
	<rect x={view.x} y={view.y} width={view.w} height={view.h} fill="var(--qs-street)" />
	<g opacity="0.72">
		{#each cells as c (c.key)}
			{@const b = turn(c)}
			<rect
				x={b.x}
				y={b.y}
				width={b.w}
				height={b.h}
				rx="0.1"
				fill={c.kind === 'garden' ? 'var(--qs-garden)' : 'var(--qs-pavement)'}
				stroke="var(--qs-kerb)"
				stroke-width="0.05"
			/>
			{#if c.kind === 'roofs'}
				{#each roofsOf({ ...b, seed: c.seed }) as r, i (i)}
					<rect x={r.x} y={r.y} width={r.w} height={r.h} rx="0.05" fill={ROOFS[r.tone]} />
					<!-- the lit half and the ridge -->
					<rect
						x={r.x}
						y={r.y}
						width={r.down ? r.w / 2 : r.w}
						height={r.down ? r.h : r.h / 2}
						fill="var(--qs-cream)"
						opacity="0.28"
					/>
				{/each}
			{:else}
				{#each spread({ ...b, seed: c.seed }, c.kind === 'garden' ? GREEN : YARD, c.kind === 'garden' ? 1.1 : 1.7) as p, i (i)}
					<Piece kind={p.kind} x={p.x} y={p.y} scale={1.15} />
				{/each}
			{/if}
		{/each}
	</g>

	{#if water}
		<rect x={water.x} y={water.y} width={water.w} height={water.h} fill="var(--qs-water)" />
		<rect x={water.x} y={water.y} width={water.w} height="0.09" fill="var(--qs-kerb)" />
		{#each ripples as r, i (i)}
			<path
				d="M{r.x} {r.y}q.25 -.14 .5 0t.5 0"
				fill="none"
				stroke="var(--qs-water-2)"
				stroke-width="0.04"
				stroke-linecap="round"
			/>
		{/each}
		{#if own.x - water.x > 2}
			<Piece kind="boat" x={own.x - 1.2} y={water.y + 0.66} scale={0.85} />
		{/if}
		{#if water.x + water.w - (own.x + own.w) > 2}
			<Piece kind="boat" x={own.x + own.w + 1.3} y={water.y + 0.66} scale={0.9} flip />
		{/if}
	{/if}
</g>
