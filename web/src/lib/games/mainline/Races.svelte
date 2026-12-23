<!--
	How long the game has left and who has the longest line, on the empty sea in the map's corner (one
	short strip on a phone). Tapping a player's line lights it on the map.
-->
<script lang="ts">
	import { seatVar } from '#lib/design/table/seats.js';
	import type { PublicView } from '#lib/engine/mainline.js';
	import { list } from '../watch.svelte.js';
	import { RULES } from './data.js';
	import { endRace, LAST_AT, lines } from './race.js';

	interface Props {
		pub: PublicView;
		me: number;
		name: (seat: number) => string;
		wide: boolean;
		/** Whose line is lit. */
		shown: number | null;
		onshow: (seat: number) => void;
	}
	let { pub, me, name, wide, shown, onshow }: Props = $props();
	const end = $derived(endRace(pub));
	const all = $derived(lines(pub));
	const top = $derived(all.filter((l) => l.leads));
	const who = (s: number) => (s === me ? 'You' : name(s));
	const n = (k: number, one: string) => `${k} ${one}${k === 1 ? '' : 's'}`;
	const left = $derived(
		end.turns !== null ? `${n(end.turns, 'turn')} left` : `${n(end.away, 'train')} away`
	);
</script>

{#if wide}
	<div class="races" data-tut="races">
		<section>
			<h3>Last round</h3>
			<p class="big">{left}</p>
			<div class="bar" aria-hidden="true"><i style:width="{end.done * 100}%"></i></div>
			{#if end.turns === null}
				<p class="small">
					Starts when anyone has {LAST_AT} trains left{end.seats.length < pub.players.length
						? `. Closest: ${list(end.seats.map(who))}`
						: ''}
				</p>
			{/if}
		</section>
		<section>
			<h3>Longest line <span>+{RULES.expressPoints}</span></h3>
			<ul>
				{#each all as l (l.seat)}
					<li>
						<button
							class:leads={l.leads}
							disabled={!l.length}
							aria-pressed={shown === l.seat}
							aria-label="{who(l.seat)}: {n(l.length, 'train')} in a row. Show it on the map"
							onclick={() => onshow(l.seat)}
						>
							<i style:background={seatVar(l.seat)}></i>
							<span class="who">{who(l.seat)}</span>
							<b class="num">{l.length}</b>
						</button>
					</li>
				{/each}
			</ul>
		</section>
	</div>
{:else}
	<div class="strip" data-tut="races">
		<span>Last round <b>{left}</b></span>
		{#if top.length}
			<button aria-pressed={shown === top[0].seat} onclick={() => onshow(top[0].seat)}>
				<i style:background={seatVar(top[0].seat)}></i>
				Longest <b>{top.length > 1 ? 'tied' : who(top[0].seat)} {top[0].length}</b>
			</button>
		{/if}
	</div>
{/if}

<style>
	.races,
	.strip {
		pointer-events: auto;
		position: absolute;
		border: 2px solid var(--ink);
		background: color-mix(in srgb, var(--surface) 90%, transparent);
		color: var(--ink);
	}
	.races {
		top: 0.6rem;
		left: 0.6rem;
		display: grid;
		width: clamp(9.4rem, 20%, 12.5rem);
		gap: 0.5rem;
		border-radius: 0.8rem;
		box-shadow: 3px 3px 0 var(--ink);
		padding: 0.5rem 0.6rem 0.4rem;
	}
	section + section {
		border-top: 1.5px solid var(--line-strong);
		padding-top: 0.4rem;
	}
	h3 {
		display: flex;
		justify-content: space-between;
		font: 600 0.75rem/1.2 var(--font-sans);
		color: var(--ink-soft);
	}
	.big {
		font: 800 1.2rem/1.25 var(--font-brand);
	}
	.small {
		font-size: 0.75rem;
		line-height: 1.25;
		color: var(--ink-soft);
	}
	.bar {
		height: 6px;
		margin: 0.2rem 0 0.3rem;
		overflow: hidden;
		border-radius: 3px;
		background: var(--line);
	}
	.bar i {
		display: block;
		height: 100%;
		background: var(--accent);
	}
	ul {
		margin-top: 0.15rem;
	}
	button {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		border-radius: 0.4rem;
		color: inherit;
	}
	.races button {
		width: 100%;
		min-height: 1.6rem;
		padding: 0 0.3rem;
		font-size: 0.85rem;
	}
	button > i {
		width: 0.7rem;
		height: 0.7rem;
		flex: none;
		border: 1.5px solid var(--ink);
		border-radius: 50%;
	}
	.who {
		min-width: 0;
		flex: 1;
		overflow: hidden;
		text-align: left;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.leads {
		font-weight: 700;
	}
	.leads .num {
		font-size: 1.05rem;
	}
	button:not(:disabled):hover {
		background: var(--surface-2);
	}
	button[aria-pressed='true'],
	button[aria-pressed='true']:hover {
		background: var(--ink);
		color: var(--surface);
	}
	.strip {
		top: 0.35rem;
		left: 0.35rem;
		display: flex;
		align-items: center;
		gap: 0.5rem;
		border-width: 1.5px;
		border-radius: 0.6rem;
		padding: 0 0.2rem 0 0.55rem;
		font-size: 0.75rem;
		white-space: nowrap;
	}
	.strip button {
		min-height: 2.75rem;
		padding: 0 0.4rem;
	}
</style>
