<!--
	The other players, one card each: their Prestige and what they hold, and in one row the badges of
	their ship parts and the faces of their crew. A tap opens their ship.
-->
<script lang="ts">
	import SeatTile from '#lib/design/table/SeatTile.svelte';
	import type { Action, PrivateView, PublicView } from '#lib/engine/driftwake.js';
	import { useArt } from '#lib/skins/art.js';
	import type { GameTable } from '../table.svelte.js';
	import { CREW_BASE, RULES, crewOf, shipPartDef } from './data.js';
	import { rivalMat } from './mat.js';
	import { paint } from './paint.js';
	import { seatStatus } from './words.js';

	interface Props {
		watch: GameTable<PublicView, PrivateView, Action>;
		pub: PublicView;
		me: number;
		detail: boolean;
		/** Nothing is being told: say who the table waits on. */
		live: boolean;
		onopen: (seat: number) => void;
	}
	let { watch, pub, me, detail, live, onopen }: Props = $props();
	const art = useArt('driftwake');
	const others = $derived(
		pub.players.map((_, k) => (me + 1 + k) % pub.players.length).filter((s) => s !== me)
	);
	const over = $derived(pub.phase === 'over');
</script>

{#each others as s (s)}
	{@const p = pub.players[s]}
	<SeatTile
		mat={rivalMat(pub, s, detail)}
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
		tut="rival-{s}"
		action="Look at {watch.name(s)}'s ship"
		onclick={() => onopen(s)}
	>
		{#snippet contents()}
			<span class="fit">
				{#each { length: RULES.sockets } as _, i (i)}
					{@const id = p.shipParts[i]}
					<span class="socket" data-socket={i} data-part={id}>
						{#if id !== undefined}<img
								src={paint.maker(shipPartDef(id).maker, art())}
								alt={shipPartDef(id).name}
								title={shipPartDef(id).name}
							/>{/if}
					</span>
				{/each}
				<span class="crew" data-crewed>
					{#each p.crew as c (c)}<img
							src={paint.face(CREW_BASE + c, art())}
							alt={crewOf(CREW_BASE + c)?.name}
							title={crewOf(CREW_BASE + c)?.name}
						/>{/each}
				</span>
			</span>
		{/snippet}
	</SeatTile>
{/each}

<style>
	.fit {
		display: flex;
		min-width: 0;
		height: 2.1rem;
		align-items: center;
		gap: 0.25rem;
	}
	.socket {
		display: grid;
		width: 2.1rem;
		height: 2.1rem;
		flex: none;
		place-items: center;
		border: 1px dashed var(--line-strong);
		border-radius: 0.35rem;
	}
	.socket:has(img) {
		border-style: solid;
		background: var(--surface-2);
	}
	.socket img {
		width: 1.7rem;
		height: 1.7rem;
		object-fit: contain;
	}
	/* crew fan rather than wrap */
	.crew {
		display: flex;
		min-width: 0;
		overflow: hidden;
		margin-left: 0.35rem;
	}
	.crew img {
		width: 1.8rem;
		min-width: 0.7rem;
		height: 2.1rem;
		flex: 0 1 auto;
		border: 1px solid var(--line-strong);
		border-radius: 0.3rem;
		object-fit: cover;
		object-position: 50% 15%;
	}
</style>
