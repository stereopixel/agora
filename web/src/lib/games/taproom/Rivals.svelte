<!--
	The other players, one card each: their points so far, what they have to spend, and in one row
	their tables, each guest small with the die they were given. A tap shows their whole tavern on
	the board.
-->
<script lang="ts">
	import SeatTile from '#lib/design/table/SeatTile.svelte';
	import type { Action, PrivateView, PublicView } from '#lib/engine/taproom.js';
	import type { GameTable } from '../table.svelte.js';
	import Die from './Die.svelte';
	import { seatedOf } from './data.js';
	import { matFor } from './mat.js';
	import { diceAt, loose } from './plan.js';
	import { seatedImg } from './story.js';
	import { seatStatus } from './words.js';

	interface Props {
		watch: GameTable<PublicView, PrivateView, Action>;
		pub: PublicView;
		me: number;
		detail: boolean;
		/** Nothing is being told: say who the table waits on. */
		live: boolean;
		/** The tavern on the board. */
		shown: number;
		onlook: (seat: number) => void;
	}
	let { watch, pub, me, detail, live, shown, onlook }: Props = $props();
	const others = $derived(
		pub.players.map((_, k) => (me + 1 + k) % pub.players.length).filter((s) => s !== me)
	);
	const over = $derived(pub.phase === 'over');
</script>

{#each others as s (s)}
	{@const p = pub.players[s]}
	<SeatTile
		mat={matFor(pub, s)}
		name={watch.name(s)}
		avatar={watch.avatar(s)}
		profile={watch.publicProfile(s)}
		bot={watch.isBot(s)}
		online={watch.isBot(s) || watch.online(s)}
		turn={live && watch.waiting.includes(s) && !over}
		status={seatStatus(pub, s, watch.waiting)}
		{over}
		compact={!detail}
		points
		showing={shown === s}
		tut="rival:{s}"
		action={shown === s ? 'Back to your tavern' : `Look at ${watch.name(s)}'s tavern`}
		onclick={() => onlook(s)}
	>
		{#snippet contents()}
			<span class="seated">
				{#each p.tables as t, i (i)}
					{@const d = diceAt(p, { type: 'table', index: i })[0]}
					<span class="guest" data-seated={i}>
						{#if t}
							<img src={seatedImg(t.face)} alt="" />
							{#if d}<span class="on">
									<Die value={d.value} seat={d.white ? null : s} size={18} />
								</span>
							{:else}<b class="num">{seatedOf(t.face)?.die}</b>{/if}
						{/if}
					</span>
				{/each}
				<span class="dice">
					{#each loose(p) as d (d.id)}<Die
							value={d.value}
							seat={d.white ? null : s}
							size={18}
						/>{/each}
				</span>
			</span>
		{/snippet}
	</SeatTile>
{/each}

<style>
	.seated {
		display: flex;
		min-width: 0;
		align-items: center;
		gap: 0.25rem;
	}
	.guest {
		position: relative;
		width: 1.75rem;
		height: 2.1rem;
		flex: none;
		overflow: hidden;
		border: 1px solid var(--line-strong);
		border-radius: 0.3rem;
		background: var(--surface-2);
	}
	img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		object-position: 50% 15%;
	}
	.on,
	.guest b {
		position: absolute;
		right: 0;
		bottom: 0;
		line-height: 1;
	}
	.guest b {
		border-radius: 0.25rem 0 0;
		background: var(--surface);
		padding: 0.1rem 0.2rem;
		font-size: 0.68rem;
	}
	.dice {
		display: flex;
		min-width: 0;
		flex-wrap: wrap;
		gap: 0.15rem;
		margin-left: 0.2rem;
	}
</style>
