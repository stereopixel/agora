<!--
	The Monastery, a path over the tavern: a large round stop for each space that gives something, a
	small step for each that doesn't, and the monks walking in their own lane above it, a line from
	each to the space it is on, so none covers another or a gift (`monastery.ts`). Your next gift is
	ringed. At its start, the evening and what tomorrow's Moon brings; at its end the one other way
	to move along it, a Counter Guest, which says what you'd reach. On a phone the path scrolls,
	kept on your own monk.
-->
<script lang="ts">
	import Sym from '#lib/design/Sym.svelte';
	import { seatVar } from '#lib/design/table/seats.js';
	import type { PublicView } from '#lib/engine/taproom.js';
	import { RULES, TURN_TRACK, bonusText, monasteryBonus, type Bonus } from '../data.js';
	import { PATH_LENGTH, SPACES, STOP, centreOf, gives, nextGift, standing } from '../monastery.js';
	import { paint } from '../paint.js';
	import type { Planner } from '../planner.svelte.js';
	import { TS } from '../symbols.js';
	import { ofType } from '../plan.js';

	interface Props {
		pub: PublicView;
		me: number;
		plan: Planner;
		name: (seat: number) => string;
	}
	let { pub, me, plan, name }: Props = $props();
	const turns = $derived(pub.turns ?? RULES.turns);
	const next = $derived(pub.turn < turns ? TURN_TRACK[pub.turn] : null);
	const mine = $derived(pub.players[me]);
	const can = $derived(plan.spending && ofType(plan.legal, 'counter').length > 0);
	const at = (x: number) => pub.players.flatMap((p, s) => (p.monastery === x ? [s] : []));

	/** How far apart monks stand, in steps: a monk's width and a little air. */
	const GAP = 1.35;
	const stands = $derived(
		standing(
			pub.players.map((p) => p.monastery),
			GAP
		)
	);
	const share = (steps: number) => `${(steps / PATH_LENGTH) * 100}%`;
	const ahead = $derived(nextGift(mine?.monastery ?? 0));
	const SHORT = (b: Bonus) =>
		b.type === 'noble' ? 'Noble' : b.type === 'serviceDenied' ? 'Send away' : bonusText(b);

	/** A space's gift as a picture: the card it is, a Thaler, or a guest sent away. */
	function gift(b: Bonus): { src: string; card: boolean; n?: number } | null {
		switch (b.type) {
			case 'card':
				return { src: paint.card({ kind: b.kind }), card: true };
			case 'noble':
				return { src: paint.card({ type: 'noble' }), card: true };
			case 'thalers':
				return { src: paint.chip('thaler'), card: false, n: b.n };
			case 'serviceDenied':
				return { src: paint.chip('denied'), card: false };
			default:
				return null;
		}
	}

	let strip = $state<HTMLElement>();
	$effect(() => {
		const x = centreOf(mine?.monastery ?? 0) / PATH_LENGTH;
		if (strip) strip.scrollTo({ left: x * strip.scrollWidth - strip.clientWidth * 0.35 });
	});
</script>

<div class="strip" data-tut="monastery-card">
	<p class="evening" title={next ? `Tomorrow: ${next.text}` : 'The last evening'}>
		<img src={paint.moon()} alt="" />
		<span>
			<b class="num"><span class="word">Evening&nbsp;</span>{pub.turn}<small>/{turns}</small></b>
			<small class="next">{next ? `Next: ${next.text}` : 'The last one'}</small>
		</span>
	</p>
	<div class="room" bind:this={strip}>
		<div class="way" style:--steps={PATH_LENGTH} style:--stop={STOP}>
			<ol class="path" aria-label="Monastery">
				{#each { length: SPACES } as _, x (x)}
					{@const b = monasteryBonus(x)}
					{@const g = gift(b)}
					{@const here = at(x)}
					<li
						data-space={x}
						class:gives={gives(x)}
						class:ahead={x === ahead.space}
						class:noble={b.type === 'noble'}
						title="{g ? bonusText(b) : x === 0 ? 'The start' : 'Nothing here'}{here.length
							? ` (${here.map(name).join(', ')})`
							: ''}"
					>
						{#if g}
							<span class="stop"><img class:card={g.card} src={g.src} alt={bonusText(b)} /></span>
							{#if g.n}<b class="n num">{g.n}</b>{/if}
						{:else}
							<span class="step" class:start={x === 0}></span>
						{/if}
					</li>
				{/each}
			</ol>
			<svg
				class="lines"
				viewBox="0 0 {PATH_LENGTH} 1"
				preserveAspectRatio="none"
				aria-hidden="true"
			>
				{#each stands as x, s (s)}
					<line
						x1={x}
						x2={centreOf(pub.players[s].monastery)}
						y1="0"
						y2="1"
						style:stroke={seatVar(s)}
						vector-effect="non-scaling-stroke"
					/>
				{/each}
			</svg>
			{#each stands as x, s (s)}
				<span
					class="monk"
					style:left={share(x)}
					data-mine={s === me ? '' : undefined}
					title={s === me ? 'You' : name(s)}
				>
					<Sym set={TS} of="monk" seat={s} size={28} label={name(s)} />
				</span>
			{/each}
		</div>
	</div>
	<button
		type="button"
		class="counter"
		class:ready={can}
		class:on={plan.staged?.from === 'counter'}
		data-tut="tile:counter"
		aria-disabled={!can}
		title="A Counter Guest leaves, and you move 1 space. {bonusText(
			monasteryBonus(ahead.space)
		)} is {ahead.steps} away. You have {mine?.counterGuests ?? 0} left."
		onclick={() => plan.useCounter()}
	>
		<span class="who">
			<Sym set={TS} of="counter" size={26} />
			<b class="left num">{mine?.counterGuests ?? 0}</b>
		</span>
		<span class="says">
			<b>+1<span class="word">&nbsp;space</span></b>
			<small>{SHORT(monasteryBonus(ahead.space))} in {ahead.steps}</small>
		</span>
	</button>
</div>

<style>
	.strip {
		--lane: 2.2rem;
		--path: 2.3rem;
		display: flex;
		align-items: stretch;
		gap: 0.4rem;
		min-width: 0;
	}
	.evening,
	.counter,
	.room {
		border: var(--ui-w) solid var(--ui-panel-line);
		border-radius: 0.55rem;
		background: var(--surface);
	}
	.evening,
	.counter {
		display: flex;
		flex: none;
		align-items: center;
		gap: 0.4rem;
		padding: 0 0.55rem;
		text-align: left;
	}
	.evening img {
		height: 1.5rem;
	}
	.evening > span,
	.says {
		display: grid;
		line-height: 1.2;
	}
	b {
		font-size: 0.82rem;
		white-space: nowrap;
	}
	small {
		color: var(--ink-soft);
		font-size: 0.7rem;
	}
	.says small {
		white-space: nowrap;
	}
	.next {
		max-width: 8.5rem;
	}
	.counter.ready {
		border-color: var(--accent);
		background: color-mix(in srgb, var(--accent) 12%, var(--surface));
		box-shadow: 2px 2px 0 var(--shadow-ink);
	}
	.counter.on {
		background: var(--accent);
		color: var(--accent-ink);
	}
	.counter.on small {
		color: inherit;
	}
	.counter:not(.ready, .on) {
		color: var(--ink-soft);
		cursor: default;
	}
	.who {
		position: relative;
		flex: none;
	}
	.left {
		position: absolute;
		right: -0.35rem;
		bottom: -0.2rem;
		min-width: 1rem;
		border: 1px solid var(--surface);
		border-radius: 1rem;
		background: var(--ink);
		padding: 0 0.2rem;
		text-align: center;
		font-size: 0.66rem;
		line-height: 0.95rem;
		color: var(--surface);
	}
	.room {
		min-width: 0;
		flex: 1;
		overflow: auto hidden;
		scrollbar-width: none;
		padding: 0.1rem 0.4rem 0.2rem;
	}
	.way {
		position: relative;
		min-width: calc(var(--steps) * 1rem);
		padding-top: var(--lane);
	}
	.path {
		display: flex;
		height: var(--path);
		align-items: center;
	}
	li {
		position: relative;
		display: grid;
		height: 100%;
		min-width: 0;
		flex: 1 1 0;
		place-items: center;
	}
	/* the road itself, under everything on it */
	li::before {
		position: absolute;
		top: calc(50% - 1.5px);
		right: 0;
		left: 0;
		height: 3px;
		background: var(--line-strong);
		content: '';
	}
	li:first-child::before {
		left: 50%;
	}
	li:last-child::before {
		right: 50%;
	}
	li.gives {
		flex-grow: var(--stop);
	}
	.step {
		position: relative;
		width: 0.6rem;
		height: 0.6rem;
		border: 2px solid var(--line-strong);
		border-radius: 50%;
		background: var(--surface);
	}
	.step.start {
		border-radius: 0.1rem;
		rotate: 45deg;
	}
	.stop {
		position: relative;
		display: grid;
		overflow: hidden;
		width: 2.2rem;
		height: 2.2rem;
		place-items: center;
		border: 2px solid var(--tp-gold-edge);
		border-radius: 50%;
		background: var(--surface-2);
	}
	.noble .stop {
		border-color: var(--tp-noble, var(--seat-6));
	}
	.ahead .stop {
		border-color: var(--accent);
		box-shadow: 0 0 0 2px var(--accent);
	}
	.stop img {
		width: 78%;
		height: 78%;
		object-fit: contain;
	}
	/* a card's face, close enough to know it by */
	.stop img.card {
		width: 100%;
		height: 100%;
		object-fit: cover;
		object-position: 50% 18%;
		scale: 1.15;
	}
	.n {
		position: absolute;
		right: calc(50% - 1.2rem);
		bottom: 0;
		min-width: 1rem;
		border-radius: 1rem;
		background: var(--ink);
		text-align: center;
		font-size: 0.68rem;
		line-height: 1rem;
		color: var(--surface);
	}
	.lines {
		position: absolute;
		top: calc(var(--lane) - 0.25rem);
		left: 0;
		width: 100%;
		height: 0.45rem;
	}
	.lines line {
		stroke-width: 2.5;
		stroke-linecap: round;
	}
	.monk {
		position: absolute;
		top: 0;
		translate: -50% 0;
		line-height: 0;
	}
	/* yours stands on a mark of its own */
	.monk[data-mine]::before {
		position: absolute;
		inset: auto -0.2rem -2px;
		height: 0.4rem;
		border-radius: 50%;
		background: var(--ink);
		content: '';
	}
	.monk :global(.sym) {
		position: relative;
		width: auto;
		height: calc(var(--lane) - 0.3rem);
	}
	@media (prefers-reduced-motion: no-preference) {
		.monk {
			transition: left 0.6s cubic-bezier(0.4, 0, 0.3, 1);
		}
	}
	@media (max-width: 1023px) and (orientation: portrait),
		(max-height: 540px) and (min-aspect-ratio: 4/3) {
		.strip {
			--lane: 1.75rem;
			--path: 1.95rem;
		}
		.stop {
			width: 1.85rem;
			height: 1.85rem;
		}
		.next,
		.word {
			display: none;
		}
		.evening,
		.counter {
			padding: 0 0.45rem;
		}
	}
	/* a phone on its side: height is what's short */
	@media (max-height: 540px) and (min-aspect-ratio: 4/3) {
		.strip {
			--lane: 1.3rem;
			--path: 1.55rem;
		}
		.stop {
			width: 1.5rem;
			height: 1.5rem;
		}
	}
</style>
