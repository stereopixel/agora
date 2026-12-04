<!--
	The continent as a printed-board-style SVG, landlocked edge to edge: the 88 playable hexes sit
	in a field of wasteland that fills the frame, so there is no sea around them. Terrain hexes,
	tracks in each seat's colour, Ports, farms, mines and Sleeper tiles come from the engine's map
	(`map.json`) and the public view; where each thing stands on a hex is `board-layout.ts`, so
	nothing overlaps. Targets (hexes the next tap can use) are ringed; the draft's tracks are
	ghosted; a tap that lands just beside a target goes to the nearest one (`games/board-hit.ts`).
-->
<script lang="ts">
	import type { PublicView } from '#lib/engine/dustreach.js';
	import { nearest, SNAP_PX } from '#lib/games/board-hit.js';
	import { fitView, type KeepOut } from '#lib/games/fit.js';
	import { prefs } from '#lib/prefs.svelte.js';
	import { scenery } from './scenery.js';
	import Scenery from './Scenery.svelte';
	import { slots, type Contents } from './board-layout.js';
	import { waterAround } from './board-water.js';
	import { CELLS, FARM_GLYPH, GOOD_GLYPH, KIND_GLYPH, tileInfo } from './data.js';
	import Glyph from './Glyph.svelte';

	interface Props {
		pub: PublicView;
		/** Hexes a tap can use now. */
		targets?: Set<number>;
		/** Tracks planned but not yet sent. */
		ghost?: [number, number][];
		me: number;
		ontap?: (hex: number) => void;
		/** The box the wasteland fills (CSS pixels) and what floats over it. */
		sea?: { w: number; h: number; keep: KeepOut[] };
	}
	let { pub, targets = new Set(), ghost = [], me, ontap, sea }: Props = $props();
	/** Hex numbers and the row and column rulers (RULES.md R1.2a). */
	const grid = $derived(prefs.hexNumbers);

	const SQ3 = Math.sqrt(3);
	const POINTS = Array.from({ length: 6 }, (_, k) => {
		const a = (Math.PI / 180) * (60 * k - 30);
		return [Math.cos(a), Math.sin(a)] as const;
	});
	const hexPath = (x: number, y: number, r = 1) =>
		POINTS.map(
			([dx, dy], i) => `${i ? 'L' : 'M'}${(x + dx * r).toFixed(3)} ${(y + dy * r).toFixed(3)}`
		).join('') + 'Z';
	const xs = CELLS.map((c) => c.x);
	const ys = CELLS.map((c) => c.y);
	const [x0, x1, y0, y1] = [
		Math.min(...xs) - 1.5,
		Math.max(...xs) + 1.5,
		Math.min(...ys) - 1.7,
		Math.max(...ys) + 1.7
	];
	const FILL = {
		coastal: 'var(--dr-coastal)',
		hills: 'var(--dr-hills)',
		outback: 'var(--dr-outback)'
	};
	/** Wasteland beyond the island, so the board is land to its frame (decoration only). */
	const WASTE = ['var(--dr-waste)', 'var(--dr-waste-2)', 'var(--dr-waste-3)'];
	const REACH = 12;
	/** Water beside the port sites (drawn over the wasteland there). */
	const bays = waterAround(CELLS);
	const bayAt = new Set(bays.map((w) => `${w.q},${w.r}`));
	/** Half a hex: one grid column's width. */
	const HALF = SQ3 / 2;
	const COLS = Array.from({ length: 18 }, (_, i) => ({ n: i + 1, x: (i + 1 - 9.5) * HALF }));
	const ROWS = Array.from({ length: 9 }, (_, i) => {
		const row = CELLS.filter((c) => c.row === i);
		return { n: i + 1, x: Math.min(...row.map((c) => c.x)) - 1.2, y: row[0].y };
	});
	const waste = (() => {
		const out: { x: number; y: number; fill: string }[] = [];
		for (let r = -REACH; r <= REACH; r++)
			for (let q = -REACH * 2; q <= REACH * 2; q++) {
				const d = Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r));
				const x = SQ3 * (q + r / 2);
				if (d <= 4 || Math.abs(x) > 24 || bayAt.has(`${q},${r}`)) continue;
				out.push({ x, y: 1.5 * r, fill: WASTE[(((q * 3 + r * 5) % 3) + 3) % 3] });
			}
		return out;
	})();
	const ROCKS = scenery(waste);
	/** What must stay clear of whatever floats: every hex, and the rulers when they show. */
	const spots = $derived([
		...CELLS.map((c) => ({ x: c.x, y: c.y, r: 0.97 })),
		...(grid
			? [
					...COLS.map((k) => ({ x: k.x, y: y0 + 0.4, r: 0.3 })),
					...ROWS.map((r) => ({ ...r, r: 0.3 }))
				]
			: [])
	]);
	const view = $derived(
		sea ? fitView(spots, sea, sea.keep) : { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }
	);
	const at = (i: number) => CELLS[i];
	const portOf = (i: number) => pub.players.findIndex((p) => p.port === i);

	/** What stands on a hex, for `slots`. */
	function contentsOf(i: number): Contents {
		const st = pub.hexes[i];
		const items: Contents['items'] = [];
		st.resources.forEach((n, g) => n > 0 && items.push({ kind: 'mine', of: g }));
		if (st.farm) items.push({ kind: 'farm', of: 0 });
		if (portOf(i) >= 0) items.push({ kind: 'port', of: 0 });
		return { tiles: st.tiles.length, items };
	}

	let svg = $state<SVGSVGElement | undefined>();
	/** A tap beside a target: the nearest target within SNAP_PX of it. */
	function snap(e: MouseEvent) {
		if (!ontap || !svg || !targets.size) return;
		const m = svg.getScreenCTM();
		if (!m) return;
		const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
		const reach = SNAP_PX / m.a;
		const t = nearest(
			{ x: p.x, y: p.y },
			reach,
			[...targets].map((i) => ({
				distance: (q: { x: number; y: number }) =>
					Math.max(0, Math.hypot(at(i).x - q.x, at(i).y - q.y) - SQ3 / 2),
				hit: () => ontap(i)
			}))
		);
		t?.hit();
	}
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions, a11y_no_noninteractive_element_interactions -->
<svg
	bind:this={svg}
	viewBox="{view.x} {view.y} {view.w} {view.h}"
	class="size-full overflow-visible"
	role="group"
	aria-label="The continent"
	onclick={snap}
>
	<defs>
		<radialGradient id="dr-vignette" cx="0" cy="0" r="17" gradientUnits="userSpaceOnUse">
			<stop offset="0.45" stop-color="black" stop-opacity="0" />
			<stop offset="1" stop-color="black" stop-opacity="0.5" />
		</radialGradient>
	</defs>
	<g aria-hidden="true">
		{#each waste as w, i (i)}
			<path d={hexPath(w.x, w.y, 1.0)} fill={w.fill} stroke="var(--dr-line)" stroke-width="0.04" />
		{/each}
		<Scenery marks={ROCKS} />
		<rect x="-30" y="-24" width="60" height="48" fill="url(#dr-vignette)" pointer-events="none" />
		{#each bays as w (`${w.q},${w.r}`)}
			<path
				d={hexPath(w.x, w.y, 1.0)}
				fill="var(--dr-water)"
				stroke="var(--dr-line)"
				stroke-width="0.04"
			/>
			<path d={hexPath(w.x, w.y, 0.8)} fill="var(--dr-water-2)" fill-opacity="0.3" />
			<path
				d="M{w.x - 0.45} {w.y + 0.05}q0.225 -0.25 0.45 0t0.45 0M{w.x - 0.3} {w.y +
					0.4}q0.15 -0.2 0.3 0t0.3 0"
				fill="none"
				stroke="white"
				stroke-opacity="0.55"
				stroke-width="0.07"
				stroke-linecap="round"
			/>
		{/each}
	</g>
	{#each CELLS as c (c.index)}
		{@const target = targets.has(c.index)}
		<g>
			<path
				d={hexPath(c.x, c.y, 0.97)}
				fill={FILL[c.terrain]}
				stroke={target ? 'var(--accent)' : 'var(--dr-line)'}
				stroke-width={target ? 0.16 : 0.05}
			/>
			<path d={hexPath(c.x, c.y, 0.8)} fill="white" fill-opacity="0.07" pointer-events="none" />
		</g>
	{/each}
	<!-- tracks -->
	{#each pub.tracks as t, i (i)}
		<line
			x1={at(t.a).x}
			y1={at(t.a).y}
			x2={at(t.b).x}
			y2={at(t.b).y}
			stroke="black"
			stroke-opacity="0.45"
			stroke-width="0.3"
			stroke-linecap="round"
		/>
		<line
			x1={at(t.a).x}
			y1={at(t.a).y}
			x2={at(t.b).x}
			y2={at(t.b).y}
			stroke="var(--seat-{t.seat})"
			stroke-width="0.19"
			stroke-linecap="round"
		/>
	{/each}
	{#each ghost as [a, b], i (i)}
		<line
			x1={at(a).x}
			y1={at(a).y}
			x2={at(b).x}
			y2={at(b).y}
			stroke="var(--seat-{me})"
			stroke-width="0.19"
			stroke-linecap="round"
			stroke-dasharray="0.25 0.2"
			opacity="0.8"
		/>
	{/each}
	<!-- things on hexes, each in its own slot -->
	{#each CELLS as c (c.index)}
		{@const st = pub.hexes[c.index]}
		{@const sl = slots(contentsOf(c.index))}
		{#if pub.phase === 'ports' && c.portSite && portOf(c.index) < 0 && !sl.items.length && !sl.tiles.length}
			<g transform="translate({c.x} {c.y})" opacity="0.4" aria-hidden="true">
				<circle
					r="0.42"
					fill="none"
					stroke="black"
					stroke-opacity="0.5"
					stroke-dasharray="0.12 0.12"
					stroke-width="0.05"
				/>
				<g transform="translate(-0.25 -0.25)"><Glyph name="port" size={0.5} color="black" /></g>
			</g>
		{/if}
		{#each sl.items as it, k (k)}
			<g transform="translate({c.x + it.x} {c.y + it.y})">
				{#if it.kind === 'mine'}
					<circle
						r={it.s / 2}
						fill="var(--dr-phosphate)"
						fill-opacity="0.95"
						stroke="black"
						stroke-opacity="0.45"
						stroke-width={it.s * 0.07}
					/>
					<g transform="translate({-it.s * 0.36} {-it.s * 0.36})">
						<Glyph name={GOOD_GLYPH[it.of]} size={it.s * 0.72} />
					</g>
					{#if st.resources[it.of] > 1}
						<text
							x={it.s * 0.34}
							y={it.s * 0.46}
							text-anchor="middle"
							font-size={it.s * 0.42}
							font-weight="800"
							fill="var(--dr-coal)"
							stroke="var(--dr-phosphate)"
							stroke-width={it.s * 0.1}
							paint-order="stroke"
						>
							{st.resources[it.of]}
						</text>
					{/if}
				{:else if it.kind === 'farm' && st.farm}
					<circle
						r={it.s / 2}
						fill={st.farm.blighted ? 'var(--dr-blight)' : 'var(--dr-farm)'}
						stroke="var(--seat-{st.farm.seat})"
						stroke-width={it.s * 0.16}
					/>
					<g
						transform="translate({-it.s * 0.34} {-it.s * 0.34})"
						opacity={st.farm.blighted ? 0.55 : 1}
					>
						<Glyph name={FARM_GLYPH[st.farm.kind]} size={it.s * 0.68} />
					</g>
				{:else if it.kind === 'port'}
					{@const port = portOf(c.index)}
					<rect
						x={-it.s / 2}
						y={-it.s / 2}
						width={it.s}
						height={it.s}
						rx={it.s * 0.2}
						fill="var(--seat-{port})"
						stroke="white"
						stroke-width={it.s * 0.09}
					/>
					<g transform="translate({-it.s * 0.34} {-it.s * 0.34})">
						<Glyph name="port" size={it.s * 0.68} color="var(--on-seat-{port})" />
					</g>
				{/if}
			</g>
		{/each}
		{#each sl.tiles as b, i (i)}
			{@const t = st.tiles[i]}
			{@const info = t.face === null ? null : tileInfo(t.face)}
			<g transform="translate({c.x + b.x} {c.y + b.y})">
				<rect
					x={-b.s / 2}
					y={-b.s / 2}
					width={b.s}
					height={b.s}
					rx={b.s * 0.18}
					fill="var(--dr-sleeper)"
					stroke="white"
					stroke-opacity="0.85"
					stroke-width={b.s * 0.08}
				/>
				<g transform="translate({-b.s * 0.36} {-b.s * 0.4})">
					<Glyph name={info ? KIND_GLYPH[info.kind] : 'unknown'} size={b.s * 0.72} color="white" />
				</g>
				{#if info && info.shield > 0}
					<rect
						x={-b.s * 0.4}
						y={b.s * 0.3}
						width={b.s * 0.8}
						height={b.s * 0.1}
						rx={b.s * 0.05}
						fill="black"
						fill-opacity="0.45"
					/>
					<rect
						x={-b.s * 0.4}
						y={b.s * 0.3}
						width={b.s * 0.8 * Math.min(1, t.damage / info.shield)}
						height={b.s * 0.1}
						rx={b.s * 0.05}
						fill="var(--danger, #e66)"
					/>
				{/if}
			</g>
		{/each}
		{#if pub.combat?.hex === c.index}
			<path
				d={hexPath(c.x, c.y, 1.0)}
				fill="none"
				stroke="var(--dr-sleeper)"
				stroke-width="0.18"
				stroke-dasharray="0.3 0.2"
			/>
		{/if}
	{/each}
	{#if grid}
		<g aria-hidden="true" font-weight="700" text-anchor="middle" pointer-events="none">
			{#each CELLS as c (c.index)}
				<text
					x={c.x}
					y={c.y + 0.86}
					font-size="0.27"
					fill="var(--ink)"
					stroke="var(--surface)"
					stroke-width="0.09"
					paint-order="stroke"
				>
					{c.index + 1}
				</text>
			{/each}
			{#each COLS as k (k.n)}
				<text
					x={k.x}
					y={y0 + 0.5}
					font-size="0.32"
					fill="white"
					stroke="black"
					stroke-width="0.1"
					paint-order="stroke"
				>
					{k.n}
				</text>
			{/each}
			{#each ROWS as r (r.n)}
				<text
					x={r.x}
					y={r.y + 0.14}
					font-size="0.38"
					fill="white"
					stroke="black"
					stroke-width="0.1"
					paint-order="stroke"
				>
					{r.n}
				</text>
			{/each}
		</g>
	{/if}
	<!-- taps -->
	{#if ontap}
		{#each CELLS as c (c.index)}
			{#if targets.has(c.index)}
				<path
					d={hexPath(c.x, c.y, 1.05)}
					fill="transparent"
					role="button"
					tabindex="0"
					aria-label="Hex {c.index + 1}, {c.terrain}"
					class="cursor-pointer outline-none"
					onclick={(e) => (e.stopPropagation(), ontap(c.index))}
					onkeydown={(e) =>
						(e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), ontap(c.index))}
				/>
			{/if}
		{/each}
	{/if}
</svg>
