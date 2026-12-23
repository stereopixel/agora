<!--
	The fleet lands (A6), shown as it happens (`story.ts`), over the middle of the board: as many
	longships as the fleet is strong sail in from the painted sea, and the guards who are up stand on
	the shore, each the figure from the board in its owner's colour. The two strengths count up over
	their side. Then it is decided: the ships are thrown back, or they run up the beach and the guards
	fall; and under the picture, what it means, with who stood for how much. Inside the board's box
	with `pointer-events: none`; decoration, the bar and the log say it in words.
-->
<script lang="ts">
	import { paced } from '#lib/design/motion/paced.svelte.js';
	import { litStyle } from '#lib/design/table/seats.js';
	import { useArt } from '#lib/skins/art.js';
	import { guardPiece, paint } from '../paint.js';
	import type { Landing } from '../landing.js';

	interface Props {
		landing: Landing;
		/** Who takes the Shield, once it says. */
		shield: number | null;
		/** How long it shows (ms at normal pace). */
		ms: number;
		me: number;
		name: (seat: number) => string;
	}
	const art = useArt('emberholm');
	let { landing: b, shield, ms, me, name }: Props = $props();

	/** The numbers count up from 0. */
	let shown = $state<[number, number]>([0, 0]);
	$effect(() => {
		const goal: [number, number] = [b.fleet, b.island];
		const start = performance.now();
		const count = 1000;
		let raf = 0;
		const tick = (now: number) => {
			const k = Math.min(1, (now - start) / count);
			shown = [Math.round(goal[0] * k), Math.round(goal[1] * k)];
			if (k < 1) raf = requestAnimationFrame(tick);
		};
		raf = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(raf);
	});

	const who = (s: number) => (s === me ? 'You' : name(s));
	/** "Ada", "Ada and you", "Ada, Basil and Cleo". */
	function list(seats: number[]): string {
		const n = [...seats]
			.sort((a, b) => (a === me ? 1 : b === me ? -1 : a - b))
			.map((s) => (s === me ? 'you' : name(s)));
		if (n.length === 1) return who(seats[0]);
		return `${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}`;
	}
	const one = (seats: number[]) => seats.length === 1 && seats[0] !== me;

	const result = $derived.by(() => {
		switch (b.outcome) {
			case 'shield': {
				const s = shield ?? b.winners[0];
				return s === undefined
					? 'The strongest defender takes a Shield'
					: `${who(s)} ${s === me ? 'take' : 'takes'} a Shield`;
			}
			case 'draw':
				return `${list(b.winners)} each draw a progress card`;
			case 'pillage':
				return b.losers.length
					? `${list(b.losers)} ${one(b.losers) ? 'loses' : b.losers.length > 1 ? 'each lose' : 'lose'} a city`
					: 'The weakest defenders lose a city';
			case 'none':
				return b.held ? 'Nobody stood guard: no reward' : 'Nobody has a city to lose';
		}
	});
	/** The seats worth naming: anyone with a guard up, and anyone the result names. */
	const rows = $derived(
		b.defenders.filter(
			(d) => d.strength > 0 || b.winners.includes(d.seat) || b.losers.includes(d.seat)
		)
	);

	/** What is won or lost, as a picture. */
	const prize = $derived.by(() => {
		if (b.outcome === 'shield') return paint.part(art(), 'shield');
		if (b.outcome === 'draw') return paint.card(art(), 'back-politics');
		if (b.outcome === 'pillage' && b.losers.length)
			return paint.piece(art(), 'city', b.losers.includes(me) ? me : b.losers[0]);
		return null;
	});

	/** The ships in ranks, the front one nearest the shore; the guards in rows facing them. */
	const MOST_SHIPS = 8;
	const ships = $derived(
		Array.from({ length: Math.min(b.fleet, MOST_SHIPS) }, (_, i) => ({
			x: 74 - Math.floor(i / 2) * 21 - (i % 2) * 9,
			y: i % 2 ? 40 : 4,
			late: i * 70
		}))
	);
	const rowsOf = $derived(b.guards.length > 5 ? 2 : 1);
	const guards = $derived.by(() => {
		const perRow = Math.ceil(b.guards.length / rowsOf);
		const step = Math.min(25, 70 / Math.max(1, perRow - 1));
		return b.guards.map((g, i) => {
			const row = i % rowsOf;
			return {
				...g,
				x: 2 + Math.floor(i / rowsOf) * step + row * (step / 2),
				y: rowsOf === 1 ? 16 : row ? 2 : 34,
				late: i * 45,
				front: rowsOf - (rowsOf === 1 ? 0 : 1 - row)
			};
		});
	});
</script>

<div class="over" aria-hidden="true" {@attach paced}>
	<div class="landing pop-sheet" class:lost={!b.held} style:--out="{ms - 300}ms">
		<div
			class="scene"
			style:background-image="url({paint.ground(art(), 'standard')}), url({art()}/sea.webp)"
		>
			<div class="ships">
				{#each ships as s, i (i)}
					<img
						src={paint.part(art(), 'fleet')}
						alt=""
						style:left="{s.x}%"
						style:bottom="{s.y}%"
						style:z-index={i % 2 ? 1 : 2}
						style:--late="{s.late}ms"
					/>
				{/each}
			</div>
			<div class="guards" class:two={rowsOf === 2}>
				{#each guards as g, i (i)}
					<img
						src={paint.piece(art(), guardPiece(g.rank, true), g.seat)}
						alt=""
						style:left="{g.x}%"
						style:bottom="{g.y}%"
						style:z-index={g.front}
						style:--late="{g.late}ms"
					/>
				{/each}
			</div>
			<span class="count fleet"><b>{shown[0]}</b> Fleet</span>
			<span class="count island">Island <b>{shown[1]}</b></span>
		</div>

		<div class="told">
			<strong class="before">The fleet lands</strong>
			{#if prize}<img class="prize" class:card={b.outcome === 'draw'} src={prize} alt="" />{/if}
			<div class="words">
				<strong>{b.held ? 'The island holds' : 'The fleet breaks through'}</strong>
				<span>{result}</span>
			</div>
			{#if rows.length}
				<ul>
					{#each rows as d (d.seat)}
						<li
							class:named={b.winners.includes(d.seat) || b.losers.includes(d.seat)}
							style={litStyle(d.seat)}
						>
							<span class="who">{d.seat === me ? 'You' : name(d.seat)}</span>
							<b>{d.strength}</b>
						</li>
					{/each}
				</ul>
			{/if}
		</div>
	</div>
</div>

<style>
	.over {
		position: absolute;
		inset: 0;
		z-index: 21;
		display: grid;
		place-items: center;
		padding: 0.75rem;
		pointer-events: none;
	}
	/* sized by the board it sits in: a phone's is small */
	.landing {
		--decided: 1.7s;
		width: min(38rem, 100%);
		container-type: inline-size;
		animation:
			rise 0.3s ease-out both,
			leave 0.3s ease-in var(--out) forwards;
	}
	/* the board's own sea and shore, cropped to where the island begins */
	.scene {
		position: relative;
		aspect-ratio: 2.7;
		overflow: hidden;
		background-position:
			0 50%,
			0 0;
		background-size:
			250% auto,
			16rem;
	}
	.ships,
	.guards {
		position: absolute;
		top: 0;
		bottom: 0;
	}
	.ships {
		left: 0;
		width: 50%;
		animation: sail 1.5s cubic-bezier(0.2, 0.6, 0.3, 1) both;
	}
	.guards {
		left: 54%;
		width: 44%;
	}
	.scene img {
		position: absolute;
		filter: drop-shadow(0 5px 4px color-mix(in srgb, var(--shadow-ink) 45%, transparent));
	}
	.ships img {
		width: 40%;
		margin-left: -14%;
		/* painted sailing left; the shore is to the right */
		scale: -1 1;
		animation:
			bob 1.1s ease-in-out var(--late) infinite alternate,
			repelled 1.6s cubic-bezier(0.3, 0, 0.6, 1) calc(var(--decided) + var(--late)) forwards;
	}
	.lost .ships img {
		animation:
			bob 1.1s ease-in-out var(--late) infinite alternate,
			beach 0.7s cubic-bezier(0.5, 0, 0.3, 1.3) calc(var(--decided) - 0.2s + var(--late)) forwards;
	}
	.guards img {
		height: 62%;
		width: auto;
		transform-origin: 50% 100%;
		animation:
			stand 0.45s cubic-bezier(0.2, 1.4, 0.4, 1) calc(0.35s + var(--late)) both,
			cheer 0.4s ease-in-out calc(var(--decided) + var(--late)) 2;
	}
	.guards.two img {
		height: 50%;
	}
	.lost .guards img {
		animation:
			stand 0.45s cubic-bezier(0.2, 1.4, 0.4, 1) calc(0.35s + var(--late)) both,
			fall 0.55s ease-in calc(var(--decided) + 0.2s + var(--late)) forwards;
	}
	.count {
		position: absolute;
		z-index: 4;
		top: 0.6rem;
		display: flex;
		align-items: center;
		gap: 0.45rem;
		border-radius: 999px;
		background: var(--surface);
		padding: 0.1rem 0.8rem;
		font: 700 0.85rem/1.3 var(--font-brand);
		box-shadow: 0 4px 12px color-mix(in srgb, var(--shadow-ink) 40%, transparent);
	}
	.count b {
		font-size: 1.6rem;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
	}
	.count.fleet {
		left: 0.6rem;
	}
	.count.fleet b {
		color: var(--ash-fleet);
	}
	.count.island {
		right: 0.6rem;
	}
	.told {
		position: relative;
		display: flex;
		min-height: 4.6rem;
		align-items: center;
		gap: 0.8rem;
		padding: 0.7rem 1rem;
	}
	/* what it means waits for the fight; until then its place says what is going on */
	.words,
	.prize {
		animation: rise 0.35s ease-out calc(var(--decided) + 0.4s) both;
	}
	.before {
		position: absolute;
		left: 1rem;
		font: 800 1.45rem/1.15 var(--font-brand);
		animation: gone 0.2s ease-in calc(var(--decided) + 0.25s) forwards;
	}
	.prize {
		width: auto;
		height: 3.4rem;
		flex: none;
	}
	.prize.card {
		border-radius: 0.35rem;
	}
	.lost .prize {
		filter: grayscale(0.75);
		rotate: -9deg;
	}
	.words {
		display: flex;
		min-width: 0;
		flex: 1;
		flex-direction: column;
		font-size: 0.95rem;
		font-weight: 600;
		line-height: 1.3;
	}
	.words strong {
		font-family: var(--font-brand);
		font-size: 1.45rem;
		font-weight: 800;
		line-height: 1.15;
	}
	.lost .words strong {
		color: var(--ash-danger);
	}
	ul {
		display: grid;
		flex: none;
		grid-auto-flow: column;
		grid-template-rows: repeat(3, auto);
		gap: 0.2rem 0.6rem;
	}
	li {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.6rem;
		border-radius: 999px;
		padding: 0.05rem 0.6rem;
		font-size: 0.8rem;
		font-weight: 600;
	}
	li b {
		font-variant-numeric: tabular-nums;
	}
	li {
		background: var(--surface-2);
	}
	/* who it is about, once it is decided */
	li.named {
		animation: named 0.3s ease-out calc(var(--decided) + 0.4s) forwards;
	}
	@keyframes named {
		to {
			background: var(--lit-tag);
			color: var(--lit-ink);
		}
	}
	.who {
		max-width: 6rem;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	/* a phone */
	@container (max-width: 26rem) {
		.scene {
			aspect-ratio: 2.1;
		}
		.count {
			top: 0.35rem;
			padding: 0 0.6rem;
			font-size: 0.75rem;
		}
		.count b {
			font-size: 1.2rem;
		}
		.told {
			flex-wrap: wrap;
			gap: 0.4rem 0.6rem;
			padding: 0.5rem 0.7rem 0.6rem;
		}
		.prize {
			height: 2.6rem;
		}
		.words {
			font-size: 0.85rem;
		}
		.before {
			top: 0.9rem;
			left: 0.7rem;
			font-size: 1.15rem;
		}
		.words strong {
			font-size: 1.15rem;
		}
		ul {
			display: flex;
			width: 100%;
			flex-wrap: wrap;
			gap: 0.2rem 0.3rem;
		}
		li {
			gap: 0.35rem;
			font-size: 0.75rem;
		}
	}
	@keyframes sail {
		0% {
			transform: translateX(-85%);
		}
	}
	@keyframes bob {
		to {
			rotate: 2.5deg;
			translate: 0 3px;
		}
	}
	@keyframes repelled {
		15% {
			transform: translateX(-12%) rotate(5deg);
		}
		100% {
			transform: translateX(330%) rotate(-4deg);
		}
	}
	@keyframes beach {
		to {
			transform: translateX(-62%) rotate(7deg);
		}
	}
	@keyframes stand {
		0% {
			opacity: 0;
			transform: translateY(-1.4rem);
		}
	}
	@keyframes cheer {
		50% {
			transform: translateY(-0.6rem);
		}
	}
	@keyframes fall {
		to {
			filter: brightness(0.72) saturate(0.7);
			transform: translateX(-12%) rotate(80deg);
		}
	}
	@keyframes rise {
		0% {
			opacity: 0;
			transform: translateY(0.4rem);
		}
	}
	@keyframes gone {
		to {
			opacity: 0;
		}
	}
	@keyframes leave {
		100% {
			opacity: 0;
			transform: scale(0.96);
		}
	}
</style>
