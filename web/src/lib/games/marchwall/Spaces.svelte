<!--
	Where the drawn tile may go, and the tile itself as you try it: a ghost under the pointer, solid
	once laid. While it is in hand every space it fits wears the moving dashes; once it is laid the
	others hold still. A flag: some turn of the tile finishes something there.
-->
<script lang="ts">
	import { signOf } from './symbols.js';
	import TileArt from './TileArt.svelte';

	interface Props {
		spaces: { x: number; y: number; closes: boolean }[];
		mark: 'march' | 'still' | 'none';
		draft: { x: number; y: number; rot: number } | null;
		/** Layout of the drawn tile. */
		drawn: number | null;
		/** The turn it would take on a space. */
		rotAt: (x: number, y: number) => number | null;
		/** Screen pixels per board unit. */
		zoom: number;
		onpick: (x: number, y: number) => void;
	}
	let { spaces, mark, draft, drawn, rotAt, zoom, onpick }: Props = $props();
	let over = $state.raw<{ x: number; y: number } | null>(null);
	const ghost = $derived.by(() => {
		if (!over || drawn === null || mark === 'none') return null;
		if (draft?.x === over.x && draft.y === over.y) return null;
		const rot = rotAt(over.x, over.y);
		return rot === null ? null : { ...over, rot };
	});
	const w = $derived(1 / zoom);
	const FLAG = signOf('town').d;
</script>

{#if mark !== 'none'}
	{#each spaces as s (`${s.x},${s.y}`)}
		{@const here = draft?.x === s.x && draft.y === s.y}
		<g
			role="button"
			tabindex="0"
			data-tut="space:{s.x},{s.y}"
			aria-label="{here ? 'Turn' : 'Place'} the tile at {s.x}, {-s.y}{s.closes
				? ', can finish something'
				: ''}"
			class="cell"
			onpointerenter={(e) => e.pointerType === 'mouse' && (over = s)}
			onpointerleave={() => (over = null)}
			onclick={(e) => e.detail === 0 && onpick(s.x, s.y)}
			onkeydown={(e) => {
				if (e.key !== 'Enter' && e.key !== ' ') return;
				e.preventDefault();
				e.stopPropagation();
				onpick(s.x, s.y);
			}}
		>
			<rect
				x={s.x * 100 + 5}
				y={s.y * 100 + 5}
				width="90"
				height="90"
				rx="9"
				class="space"
				class:still={mark === 'still'}
				style:stroke-width={1.5 * w}
			/>
			{#if mark === 'march'}
				<rect
					x={s.x * 100 + 5}
					y={s.y * 100 + 5}
					width="90"
					height="90"
					rx="9"
					pathLength="100"
					class="act-mark"
					style="--act-w: {2.6 * w}"
				/>
				{#if s.closes}
					<g transform="translate({s.x * 100 + 50} {s.y * 100 + 50})" class="closes">
						<circle r="15" />
						<path d={FLAG} transform="translate(-10.5 -11) scale(0.88)" />
					</g>
				{/if}
			{/if}
		</g>
	{/each}
{/if}

{#if ghost && drawn !== null}
	<g transform="translate({ghost.x * 100} {ghost.y * 100})" opacity="0.72" pointer-events="none">
		<TileArt layout={drawn} rot={ghost.rot} />
	</g>
{/if}
{#if draft && drawn !== null}
	<g transform="translate({draft.x * 100} {draft.y * 100})" pointer-events="none">
		<rect x="3" y="7" width="100" height="100" class="lift" />
		<g transform="translate(0 -3)">
			<TileArt layout={drawn} rot={draft.rot} />
			<rect x="1" y="1" width="98" height="98" class="frame" style:stroke-width={3 * w} />
		</g>
	</g>
{/if}

<style>
	.cell {
		cursor: pointer;
		outline: none;
	}
	.space {
		fill: var(--surface);
		fill-opacity: 0.42;
		stroke: var(--ink);
		stroke-opacity: 0.35;
	}
	.space.still {
		fill-opacity: 0.18;
	}
	.cell:hover .space,
	.cell:focus-visible .space {
		fill-opacity: 0.7;
		stroke-opacity: 1;
	}
	.closes {
		pointer-events: none;
	}
	.closes circle {
		fill: var(--surface);
		stroke: var(--accent);
		stroke-width: 1.8;
	}
	.closes path {
		fill: var(--accent);
	}
	.lift {
		fill: var(--mw-edge);
		opacity: 0.5;
	}
	.frame {
		fill: none;
		stroke: var(--accent);
	}
</style>
