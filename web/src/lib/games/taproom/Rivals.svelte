<!--
	The other seats (M16): `SeatPanel compact` in the rail on wide screens (fitting 3 opponents +
	log at 1440×900), and compact chips in a strip over the board on narrow screens. Tap any rival
	to inspect their tavern.
-->
<script lang="ts">
	import OpponentMat from '#lib/design/table/OpponentMat.svelte';
	import SeatPanel from '#lib/design/table/SeatPanel.svelte';
	import { panelOf } from '#lib/design/table/panel.js';
	import type { Mat } from '#lib/design/table/mat.js';
	import type { Action, PrivateView, PublicView } from '#lib/engine/taproom.js';
	import type { GameTable } from '../table.svelte.js';
	import { oppStatus } from './words.js';

	interface Props {
		variant: 'rail' | 'strip';
		watch: GameTable<PublicView, PrivateView, Action>;
		seats: number[];
		mats: Mat[];
		/** The tavern on the board now. */
		viewing: number;
		onlook: (seat: number) => void;
	}
	let { variant, watch, seats, mats, viewing, onlook }: Props = $props();
	const { name, isBot, online, avatar } = $derived(watch);
	const pub = $derived(watch.pub);
	const status = (s: number) => (pub ? oppStatus(pub, s, watch.waiting) : null);
	const onTurn = (s: number) => watch.waiting.length === 1 && watch.waiting[0] === s;
</script>

{#if variant === 'rail'}
	{#each seats as s (s)}
		<div data-mat-seat={s} data-tut={`rival:${s}`}>
			<SeatPanel
				compact
				{...panelOf(mats[s])}
				name={name(s)}
				bot={isBot(s)}
				online={isBot(s) || online(s)}
				turn={onTurn(s)}
				last={status(s)}
				onshow={() => onlook(s)}
				showing={viewing === s}
			/>
		</div>
	{/each}
{:else}
	<ul class="flex gap-2 overflow-x-auto px-2 pt-2 text-ink" aria-label="The other players">
		{#each seats as s (s)}
			<li data-mat-seat={s} data-tut={`rival:${s}`}>
				<OpponentMat
					variant="mini"
					mat={mats[s]}
					name={name(s)}
					avatar={avatar(s)}
					bot={isBot(s)}
					online={isBot(s) || online(s)}
					turn={onTurn(s)}
					onclick={() => onlook(s)}
				/>
			</li>
		{/each}
	</ul>
{/if}
