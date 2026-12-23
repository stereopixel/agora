<!--
	The fleet lands (A6), told over the middle of the board (`story.ts`): the fleet's strength and the
	island's count up and face off; each seat's guard strength shows, the strongest ringed when the
	island holds, the weakest with a city to lose ringed when it falls; then the result is stamped
	and one line says what it means. Inside the board's box with `pointer-events: none`; decoration,
	the bar and the log say it in words.
-->
<script lang="ts">
	import SeatChip from '#lib/design/SeatChip.svelte';
	import Icon from '#lib/design/Icon.svelte';
	import { useArt } from '#lib/skins/art.js';
	import { paint } from '../paint.js';
	import type { Landing } from '../landing.js';

	interface Props {
		landing: Landing;
		/** Who takes the Shield, once it says. */
		shield: number | null;
		/** How long it shows (ms), and the story's pace. */
		ms: number;
		pace: number;
		me: number;
		name: (seat: number) => string;
	}
	const art = useArt('emberholm');
	let { landing: b, shield, ms, pace, me, name }: Props = $props();

	/** The numbers count up from 0. */
	let shown = $state<[number, number]>([0, 0]);
	$effect(() => {
		const goal: [number, number] = [b.fleet, b.island];
		const start = performance.now();
		const count = 800;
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
	/** The seats worth showing: anyone with a guard up, and anyone the result names. */
	const rows = $derived(
		b.defenders.filter(
			(d) => d.strength > 0 || b.winners.includes(d.seat) || b.losers.includes(d.seat)
		)
	);
</script>

<div class="over" aria-hidden="true">
	<div class="landing" class:won={!b.held} style:--out="{ms / pace - 300}ms">
		<span class="head">
			<img class="ship" src={paint.part(art(), 'fleet')} alt="" />
			The fleet lands
		</span>

		<span class="face">
			<span class="side fleet" class:ahead={!b.held}>
				<span class="n">{shown[0]}</span>
				<span class="what">fleet</span>
			</span>
			<span class="vs">against</span>
			<span class="side island" class:ahead={b.held}>
				<span class="n">{shown[1]}</span>
				<span class="what"><Icon name="shield" size={12} /> island</span>
			</span>
		</span>

		{#if rows.length}
			<ul class="guards">
				{#each rows as d (d.seat)}
					<li class:best={b.winners.includes(d.seat)} class:lost={b.losers.includes(d.seat)}>
						<SeatChip seat={d.seat} name={name(d.seat)} size="xs" />
						<span class="who">{d.seat === me ? 'You' : name(d.seat)}</span>
						<span class="pips" aria-label="{d.strength} guard strength">
							{#each { length: Math.min(d.strength, 9) } as _, i (i)}<i></i>{/each}
							{#if !d.strength}<em>none</em>{/if}
						</span>
					</li>
				{/each}
			</ul>
		{/if}

		<span class="stamp">{b.held ? 'The island holds' : 'The fleet wins'}</span>
		<span class="result">{result}</span>
		<span class="after">Every guard stands down · the fleet sails back out</span>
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
	.landing {
		--tone: var(--good);
		display: flex;
		width: min(22rem, 100%);
		border: 2px solid var(--shadow-ink);
		border-radius: 0.8rem;
		background: var(--surface);
		padding: 0.8rem 1.1rem;
		color: var(--ink);
		box-shadow: 5px 5px 0 var(--shadow-ink);
		animation:
			rise 0.22s ease-out both,
			leave 0.3s ease-in var(--out) forwards;
		flex-direction: column;
		align-items: center;
		gap: 0.55rem;
	}
	.landing.won {
		--tone: var(--ash-danger);
	}
	.head {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		font-size: 0.8rem;
		font-weight: 650;
		letter-spacing: 0.02em;
		color: var(--ink-soft);
		text-transform: uppercase;
	}
	.ship {
		height: 2.2rem;
		width: auto;
		animation: bob 1.2s ease-in-out 2 alternate;
	}
	.face {
		display: flex;
		align-items: center;
		gap: 0.9rem;
	}
	.side {
		display: flex;
		min-width: 4.5rem;
		flex-direction: column;
		align-items: center;
		border-radius: 0.9rem;
		padding: 0.35rem 0.6rem;
		transition:
			transform 0.3s,
			background-color 0.3s;
	}
	.n {
		font-size: 2.4rem;
		font-weight: 800;
		line-height: 1;
		font-variant-numeric: tabular-nums;
	}
	.what {
		display: flex;
		align-items: center;
		gap: 0.2rem;
		font-size: 0.75rem;
		font-weight: 600;
		color: var(--ink-soft);
	}
	.fleet .n {
		color: var(--ash-fleet);
	}
	.side.ahead {
		background: color-mix(in srgb, var(--tone) 14%, transparent);
		animation: ahead 0.4s cubic-bezier(0.3, 1.6, 0.5, 1) 0.9s both;
	}
	.vs {
		font-size: 0.75rem;
		color: var(--ink-soft);
	}
	.guards {
		display: flex;
		max-width: 100%;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.3rem;
		animation: rise 0.35s ease-out 1.1s both;
	}
	.guards li {
		display: flex;
		align-items: center;
		gap: 0.3rem;
		border-radius: 999px;
		background: var(--surface-2);
		padding: 0.15rem 0.5rem 0.15rem 0.2rem;
		font-size: 0.75rem;
		font-weight: 600;
	}
	.guards li.best {
		box-shadow: 0 0 0 2px var(--good);
	}
	.guards li.lost {
		box-shadow: 0 0 0 2px var(--ash-danger);
	}
	.who {
		max-width: 5.5rem;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.pips {
		display: flex;
		gap: 2px;
	}
	.pips i {
		width: 0.4rem;
		height: 0.75rem;
		border-radius: 2px;
		background: var(--ink-soft);
	}
	.pips em {
		font-style: normal;
		font-weight: 500;
		color: var(--ink-soft);
	}
	.stamp {
		border: 2px solid var(--tone);
		border-radius: 0.6rem;
		padding: 0.2rem 0.7rem;
		color: var(--tone);
		font-size: 1.15rem;
		font-weight: 800;
		letter-spacing: 0.01em;
		animation: stamp 0.45s cubic-bezier(0.3, 1.6, 0.5, 1) 1.7s both;
	}
	.result {
		text-align: center;
		font-size: 0.95rem;
		font-weight: 650;
		animation: rise 0.35s ease-out 2.2s both;
	}
	.after {
		text-align: center;
		font-size: 0.75rem;
		color: var(--ink-soft);
		animation: rise 0.35s ease-out 2.6s both;
	}
	@keyframes bob {
		to {
			transform: translateY(-2px) rotate(-6deg);
		}
	}
	@keyframes ahead {
		0% {
			transform: none;
		}
		100% {
			transform: scale(1.12);
		}
	}
	@keyframes rise {
		0% {
			opacity: 0;
			transform: translateY(0.4rem);
		}
		100% {
			opacity: 1;
			transform: none;
		}
	}
	@keyframes stamp {
		0% {
			opacity: 0;
			transform: scale(1.8) rotate(-8deg);
		}
		100% {
			opacity: 1;
			transform: rotate(-3deg);
		}
	}
	@keyframes leave {
		100% {
			opacity: 0;
			transform: scale(0.95);
		}
	}
</style>
