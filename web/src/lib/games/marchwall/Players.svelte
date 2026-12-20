<!--
	Everyone at the table, floating over the board's top corners (M16 `SeatPanel`, compact): you on
	the left, the others on the right, each with their points, the followers still at home and the
	last thing they did. Small, so the board shows round and under them. On phones, one row of chips.
	Tapping a player picks out their followers on the board.
-->
<script lang="ts">
	import SeatPanel from '#lib/design/table/SeatPanel.svelte';
	import type { PublicProfile } from '#lib/profile/profile.svelte.js';
	import { followerHref } from './px.js';
	import { useArt } from '#lib/skins/art.js';

	export interface Player {
		seat: number;
		name: string;
		avatar?: string | null;
		profile?: PublicProfile | null;
		bot: boolean;
		online: boolean;
		score: number;
		/** Followers at home. */
		supply: number;
		turn: boolean;
		last: string | null;
	}
	interface Props {
		players: Player[];
		me: number;
		/** The seat whose followers the board picks out, if any. */
		spotlit: number | null;
		/** A panel tapped: pick out that seat's followers, or stop. */
		onspotlight: (seat: number) => void;
	}
	let { players, me, spotlit, onspotlight }: Props = $props();
	const art = useArt('marchwall');
	/** Followers each player has (R1.2). */
	const FOLLOWERS = 7;
	const you = $derived(players.find((p) => p.seat === me));
	const others = $derived(players.filter((p) => p.seat !== me));
</script>

{#snippet home(p: Player)}
	<span class="pips" role="img" aria-label="{p.supply} of {FOLLOWERS} followers at home">
		{#each { length: FOLLOWERS } as _, i (i)}
			<span class:gone={i >= p.supply}>
				<img src={followerHref(art(), p.seat)} alt="" aria-hidden="true" draggable="false" />
			</span>
		{/each}
	</span>
{/snippet}

{#snippet panel(p: Player)}
	<div data-tut="seat:{p.seat}">
		<SeatPanel
			seat={p.seat}
			name={p.seat === me ? 'You' : p.name}
			score={p.score}
			avatar={p.avatar ?? null}
			profile={p.profile ?? null}
			portrait={followerHref(art(), p.seat)}
			you={p.seat === me}
			turn={p.turn}
			last={p.seat === me ? null : p.last}
			bot={p.bot}
			online={p.online}
			compact
			class="box"
			showing={spotlit === p.seat}
			onshow={() => onspotlight(p.seat)}
		>
			{@render home(p)}
		</SeatPanel>
	</div>
{/snippet}

<div class="corners" aria-label="Players">
	<div class="side">
		{#if you}{@render panel(you)}{/if}
	</div>
	<div class="side right">
		{#each others as p (p.seat)}{@render panel(p)}{/each}
	</div>
</div>

<ul class="chips" aria-label="Players">
	{#each players as p (p.seat)}
		<li
			class="chip plate"
			class:turn={p.turn}
			data-tut="seat:{p.seat}"
			style="--colour: var(--seat-{p.seat % 8})"
		>
			<button
				aria-pressed={spotlit === p.seat}
				aria-label="{p.seat === me
					? 'You'
					: p.name}: {p.score} points, {p.supply} at home. Show their followers"
				onclick={() => onspotlight(p.seat)}
			>
				<img src={followerHref(art(), p.seat)} alt="" aria-hidden="true" draggable="false" />
				<b class="num">{p.score}</b>
				<span class="who">
					<span class="truncate">{p.seat === me ? 'You' : p.name}</span>
					<small>{p.supply} left</small>
				</span>
			</button>
		</li>
	{/each}
</ul>

<style>
	.corners {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		gap: 0.5rem;
		padding: 0 0.5rem;
		pointer-events: none;
	}
	.side {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}
	.side.right {
		flex-flow: row-reverse wrap;
		align-items: flex-start;
		max-width: 62%;
	}
	.corners :global(.box) {
		width: 15.5rem;
		pointer-events: auto;
	}
	.pips {
		display: flex;
		gap: 2px;
		align-items: end;
	}
	.pips :global(img) {
		height: 1.4rem;
		width: auto;
	}
	.pips .gone {
		opacity: 0.3;
		filter: grayscale(1);
	}
	.chips {
		display: none;
	}
	@media (max-width: 639px) {
		.corners {
			display: none;
		}
		.chips {
			display: flex;
			gap: 0.35rem;
			padding: 0 0.35rem;
		}
		.chip {
			position: relative;
			flex: 1;
			min-width: 0;
			pointer-events: auto;
		}
		.chip button {
			display: flex;
			width: 100%;
			min-height: 44px;
			align-items: center;
			gap: 0.35rem;
			padding: 0.3rem 0.45rem 0.3rem 0.6rem;
			color: inherit;
			text-align: left;
		}
		.chip button[aria-pressed='true'] {
			box-shadow: inset 0 0 0 3px var(--colour);
			border-radius: inherit;
		}
		.chip::before {
			content: '';
			position: absolute;
			inset: 0 auto 0 0;
			width: 4px;
			border-radius: var(--plate-radius) 0 0 var(--plate-radius);
			background: var(--colour);
		}
		.chip.turn {
			outline: 2px solid var(--on-plate-hot);
			outline-offset: -1px;
		}
		.chip :global(img) {
			height: 1.75rem;
			width: auto;
		}
		.chip b {
			font-size: 1.25rem;
			line-height: 1;
		}
		.who {
			display: grid;
			min-width: 0;
			font-size: 0.8rem;
			font-weight: 600;
			line-height: 1.15;
		}
		.who small {
			white-space: nowrap;
			font-size: 0.78rem;
			font-weight: 500;
			color: var(--on-plate-soft);
		}
	}
</style>
