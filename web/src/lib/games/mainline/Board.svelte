<!--
	The map of Europe with its railway routes, in board units (`layout.json`). A free route is a row
	of paper slots outlined in its colour, each with the colour's shape; a built one is solid painted
	carriages in the owner's colour, yours with your badge. A tunnel has sleepers down both sides, a
	ferry shows the locomotives it needs. Everything a story draws sits here too, so it stays on its
	place under any camera.
-->
<script lang="ts">
	import { seatVar } from '#lib/design/table/seats.js';
	import type { PublicView } from '#lib/engine/mainline.js';
	import { useArt } from '#lib/skins/art.js';
	import { alongSegment, nearest, SNAP_PX, unitsPerPixel, type Target } from '../board-hit.js';
	import type { View } from '../fit.js';
	import { city, LAYOUT, RULES, routeName, routeText } from './data.js';
	import type { Marks } from './marks.js';
	import { MAP_AT, paint } from './paint.js';
	import Spaces from './Spaces.svelte';
	import { READ } from './closing.js';
	import type { Scene } from './story.js';
	import TrailLine from './Trail.svelte';
	import type { Trail } from './trail.js';

	interface Props {
		pub: PublicView;
		me: number;
		name: (seat: number) => string;
		marks: Marks;
		/** Being built on, or looked at. */
		route: number | null;
		city: number | null;
		/** Tickets pointed at or picked: their cities light up, with a line between. */
		tickets: readonly number[];
		/** Only this seat's railway stands out. */
		seat: number | null;
		/** Only these routes stand out: a player's longest line. */
		only?: readonly number[] | null;
		/** What earned the score being looked at, drawn along the trains. */
		trail?: Trail | null;
		/** The game is over: every built route says what it scored. */
		points?: boolean;
		scene: Scene | null;
		/** The story's pace: 2 is twice as fast. */
		pace?: number;
		view: View;
		onroute: (route: number) => void;
		oncity: (city: number) => void;
	}
	let {
		pub,
		me,
		name,
		marks,
		route,
		city: picked,
		tickets,
		seat,
		only = null,
		trail = null,
		points = false,
		scene,
		pace = 1,
		view,
		onroute,
		oncity
	}: Props = $props();
	const art = useArt('mainline');

	const score = $derived(scene?.kind === 'score' ? scene : null);
	/** The ticket being counted. */
	const counting = $derived(score?.what.of === 'ticket' ? score.what : null);
	/** Tickets with a line straight between their cities: wished for, or never joined. */
	const wished = $derived(counting && !counting.ok ? [...tickets, counting.ticket] : tickets);
	const lit = $derived(
		(counting ? [...tickets, counting.ticket] : tickets).flatMap((t) => [
			RULES.tickets[t].a,
			RULES.tickets[t].b
		])
	);
	const choosing = $derived(marks.routes.size > 0);
	const stationOf = $derived(
		new Map(pub.players.flatMap((p, s) => p.stations.map((c) => [c, s] as const)))
	);
	const faded = (i: number) => {
		const owner = pub.owners[i];
		if (only) return !only.includes(i);
		if (seat !== null) return owner !== seat;
		if (score?.trail) return !score.trail.routes.includes(i);
		if (score) return owner !== score.seat;
		if (route !== null && marks.routes.size) return i !== route && owner === null;
		return pub.closed.includes(i) || (choosing && owner === null && !marks.routes.has(i));
	};
	const markOf = (i: number) => {
		if (!marks.routes.has(i)) return route === i ? 'looked' : null;
		return route === i ? 'chosen' : route === null ? 'act-mark' : null;
	};

	let svg = $state<SVGSVGElement>();
	let width = $state(0);
	/** City names stay readable where the whole map is drawn small. */
	const letters = $derived(width ? Math.min(16, Math.max(13.4, (9.6 * view.w) / width)) : 13.4);
	/** The middle of a city's name: a tap on the name, or between it and its dot, is a tap on the city. */
	const nameAt = (i: number) => {
		const { x, y, label } = LAYOUT.cities[i];
		const half = (city(i).length * letters * 0.55) / 2;
		const [dx, dy, anchor] = label;
		return {
			x: x + dx + (anchor === 'start' ? half : anchor === 'end' ? -half : 0),
			y: y + dy - letters / 3
		};
	};
	const targets = $derived<Target[]>([
		...LAYOUT.cities.flatMap((c, i): Target[] =>
			marks.cities.size && marks.cities.has(i)
				? [{ distance: alongSegment(c, nameAt(i)), hit: () => oncity(i) }]
				: []
		),
		...(marks.cities.size
			? []
			: LAYOUT.routes.map((r, i): Target => {
					const sides = r.spaces.map(([x, y, turn]) => {
						const a = (turn * Math.PI) / 180;
						const dx = (Math.cos(a) * r.size) / 2;
						const dy = (Math.sin(a) * r.size) / 2;
						return alongSegment({ x: x - dx, y: y - dy }, { x: x + dx, y: y + dy });
					});
					return { distance: (p) => Math.min(...sides.map((d) => d(p))), hit: () => onroute(i) };
				}))
	]);
	function tap(e: MouseEvent) {
		const m = svg?.getScreenCTM();
		if (!m) return;
		const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
		nearest(p, SNAP_PX * 0.7 * unitsPerPixel(m), targets)?.hit();
	}
	const key = (f: () => void) => (e: KeyboardEvent) => {
		if (e.key !== 'Enter' && e.key !== ' ') return;
		e.preventDefault();
		f();
	};
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<svg
	bind:this={svg}
	viewBox="{view.x} {view.y} {view.w} {view.h}"
	preserveAspectRatio="xMidYMid slice"
	class="board"
	style:--letters="{letters}px"
	bind:clientWidth={width}
	role="group"
	aria-label="The map of Europe"
	data-tut="map"
	onclick={tap}
>
	<image href={paint.map(art())} x={MAP_AT.x} y={MAP_AT.y} width={MAP_AT.w} height={MAP_AT.h} />

	{#each RULES.routes as r, i (i)}
		{@const rolling = scene?.kind === 'roll' && scene.route === i}
		{@const owner = rolling ? scene.seat : pub.owners[i]}
		{@const marked = marks.routes.has(i)}
		<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
		<g
			class="route"
			class:faded={faded(i)}
			class:soft={choosing && route === null}
			data-route={i}
			data-tut="route:{i}"
			data-mine={owner === me || undefined}
			role={marked ? 'button' : 'img'}
			tabindex={marked ? 0 : undefined}
			aria-label="{routeName(i)}. {owner === null
				? `${r.colour ?? 'any colour'}. ${routeText(i)}`
				: `Built by ${name(owner)}`}"
			aria-pressed={marked ? route === i : undefined}
			onkeydown={marked ? key(() => onroute(i)) : undefined}
		>
			<Spaces
				route={i}
				{owner}
				mine={owner === me}
				{rolling}
				points={points || (score?.what.of === 'routes' && owner === score.seat)}
				mark={markOf(i)}
			/>
		</g>
	{/each}

	{#each wished as t (t)}
		{@const a = LAYOUT.cities[RULES.tickets[t].a]}
		{@const b = LAYOUT.cities[RULES.tickets[t].b]}
		{@const d = `M${a.x} ${a.y}Q${(a.x + b.x) / 2} ${(a.y + b.y) / 2 - 40} ${b.x} ${b.y}`}
		<path class="wish casing" {d} />
		<path class="wish" {d} />
	{/each}

	<!-- under the cities' names -->
	{#if score?.trail}
		{#key score.trail}<TrailLine
				trail={score.trail}
				ms={score.draw / pace}
				wait={READ / pace}
			/>{/key}
	{:else if trail}<TrailLine {trail} />{/if}

	{#each LAYOUT.cities as c, i (i)}
		{@const [dx, dy, anchor] = c.label}
		{@const built = scene?.kind === 'station' && scene.city === i}
		{@const owner = built ? scene.seat : (stationOf.get(i) ?? null)}
		{@const can = marks.cities.has(i)}
		<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
		<g
			class="city"
			class:off={marks.cities.size > 0 && !can}
			data-city={i}
			data-tut="city:{i}"
			transform="translate({c.x} {c.y})"
			role={can ? 'button' : undefined}
			tabindex={can ? 0 : undefined}
			aria-label={can ? `A station in ${city(i)}` : undefined}
			aria-pressed={can ? picked === i : undefined}
			onkeydown={can ? key(() => oncity(i)) : undefined}
		>
			{#if lit.includes(i)}<circle r="17" class="glow" />{/if}
			<circle r="6.4" class="dot" />
			{#if owner !== null}
				<g class:landing={built} data-mine={owner === me || undefined}>
					<circle r="17" class="plot" style:fill={seatVar(owner)} />
					<circle r="14.4" class="yard" />
					<image href={paint.station(owner, art())} x="-14" y="-18.5" width="28" height="30.7" />
				</g>
			{/if}
			{#if can && (picked === null || picked === i)}
				<circle r="12" class={picked === i ? 'chosen' : 'act-mark'} />
			{/if}
			<text x={dx} y={dy} text-anchor={anchor} class:big={lit.includes(i)}>{city(i)}</text>
		</g>
	{/each}
</svg>

<style>
	/* a station is its owner's colour, on paper in a ring of it (straight on the map it drowned in the trains), so whose it is reads from across the table */
	.plot {
		stroke: var(--ml-ink);
		stroke-width: 1.6;
	}
	.yard {
		fill: var(--ml-paper);
	}
	.board {
		display: block;
		width: 100%;
		height: 100%;
		background: var(--ml-sea);
		user-select: none;
	}
	.route,
	.city {
		outline: none;
		transition: opacity 180ms ease;
	}
	.route[role='button'],
	.city[role='button'] {
		cursor: pointer;
	}
	.faded {
		opacity: 0.3;
	}
	/* not yours to pay for yet, but a tap says what it needs */
	.faded.soft {
		opacity: 0.6;
	}
	.dot {
		fill: var(--ml-paper);
		stroke: var(--ml-ink);
		stroke-width: 2.4;
	}
	.off .dot {
		opacity: 0.5;
	}
	.act-mark,
	.chosen {
		--act-w: 2.4;
	}
	.chosen {
		fill: color-mix(in srgb, var(--accent) 22%, transparent);
		stroke: var(--accent);
		stroke-width: 3;
	}
	.route:focus-visible :global(.act-mark),
	.city:focus-visible .act-mark {
		--act-w: 4;
	}
	.wish {
		fill: none;
		stroke: var(--accent);
		stroke-width: 6;
		stroke-dasharray: 15 9;
		pointer-events: none;
		animation: march 900ms linear infinite;
	}
	.casing {
		stroke: var(--ml-paper);
		stroke-width: 11;
		stroke-dasharray: none;
		stroke-linecap: round;
		animation: none;
	}
	@keyframes march {
		to {
			stroke-dashoffset: -24;
		}
	}
	.glow {
		fill: color-mix(in srgb, var(--ml-gold) 70%, transparent);
		stroke: var(--accent);
		stroke-width: 3;
	}
	text {
		fill: var(--ml-ink);
		stroke: var(--ml-paper);
		stroke-width: 3.6;
		stroke-linejoin: round;
		paint-order: stroke;
		font: 700 var(--letters) var(--font-sans);
		pointer-events: none;
	}
	.big {
		font-size: calc(var(--letters) * 1.3);
	}
	.landing {
		animation: land 520ms cubic-bezier(0.3, 0.7, 0.3, 1.2) 150ms backwards;
	}
	@keyframes land {
		from {
			opacity: 0;
			transform: translateY(-46px) scale(1.5);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.landing,
		.wish {
			animation: none;
		}
	}
</style>
