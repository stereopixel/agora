<!--
	The board: the Monastery along the top, one player's tavern under it (its tables, the four tiles
	that take dice, the five that don't) and the dice tray. It is laid out in the page and always
	whole, on a phone too, so there is nothing to pan or zoom; the cards take the room that's left.
-->
<script lang="ts">
	import type { PublicView, Tile as TileName } from '#lib/engine/taproom.js';
	import { TURN_TRACK } from '../data.js';
	import type { Planner } from '../planner.svelte.js';
	import { DICE_TILES } from '../plan.js';
	import type { Scene } from '../story.js';
	import BonusChoice from './BonusChoice.svelte';
	import DiceTray from './DiceTray.svelte';
	import Tables from './Tables.svelte';
	import Tile from './Tile.svelte';
	import TrackStrip from './TrackStrip.svelte';

	interface Props {
		pub: PublicView;
		/** Whose tavern is shown. */
		seat: number;
		me: number;
		plan: Planner;
		name: (seat: number) => string;
		held: ReadonlyMap<string, unknown>;
		scene: Scene | null;
		/** The room floating things take along the top and bottom. */
		top: number;
		bottom: number;
	}
	let { pub, seat, me, plan, name, held, scene, top, bottom }: Props = $props();
	const REST: TileName[] = ['tables', 'server', 'dishwasher', 'safe', 'storage'];
	const p = $derived(pub.players[seat]);
	const yours = $derived(seat === me);
	const marks = $derived(yours ? plan.marks : null);
	const choosing = $derived(yours && pub.phase === 'bonus' && !!TURN_TRACK[pub.turn - 1]?.options);
</script>

<div
	class="tavern"
	data-tavern={seat}
	data-fits
	style="padding-top: {top + 8}px; padding-bottom: {bottom + 8}px"
>
	<TrackStrip {pub} {me} {plan} {name} />
	<div class="hall" data-tut={yours ? 'tavern-board' : undefined}>
		{#if choosing}
			<BonusChoice {pub} {me} {plan} />
		{:else}
			<Tables {p} {seat} {yours} {plan} {marks} {held} />
		{/if}
	</div>
	<div class="work">
		{#each DICE_TILES as t (t)}<Tile tile={t} {p} {seat} {yours} {plan} {marks} dice />{/each}
	</div>
	<div class="rest">
		{#each REST as t (t)}<Tile tile={t} {p} {seat} {yours} {plan} {marks} />{/each}
	</div>
	<DiceTray {pub} {seat} {me} {plan} {marks} {name} rolling={scene?.kind === 'dice'} />
</div>

<style>
	.tavern {
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		padding-inline: 0.6rem;
		color: var(--ink);
	}
	.hall {
		min-height: 0;
		flex: 1;
		container-type: size;
	}
	.work {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 0.5rem;
	}
	.rest {
		display: grid;
		grid-template-columns: repeat(5, minmax(0, 1fr));
		gap: 0.5rem;
	}
	@media (max-width: 1023px) and (orientation: portrait),
		(max-height: 540px) and (min-aspect-ratio: 4/3) {
		.tavern {
			gap: 0.3rem;
			padding-inline: 0.4rem;
		}
		.work {
			gap: 0.3rem;
		}
		.rest {
			display: none;
		}
	}
</style>
