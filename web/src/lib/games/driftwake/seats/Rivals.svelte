<!--
	The others (M16): `SeatPanel compact` in the rail on wide screens (fitting 3 rivals + log at
	1440×900 without scrolling), and compact chips in a strip over the board on narrow screens.
	Tap any rival to inspect their ship.
-->
<script lang="ts">
	import OpponentMat from '#lib/design/table/OpponentMat.svelte';
	import SeatPanel from '#lib/design/table/SeatPanel.svelte';
	import { panelOf } from '#lib/design/table/panel.js';
	import type { Action, PrivateView, PublicView } from '#lib/engine/driftwake.js';
	import type { GameTable } from '../../table.svelte.js';
	import { lastLine } from '../eventText.logic.js';
	import type { matFor } from '../mat.js';
	import { paint } from '../paint.js';
	import { oppStatus } from '../prompt.logic.js';

	interface Props {
		variant: 'rail' | 'strip';
		watch: GameTable<PublicView, PrivateView, Action>;
		seats: number[];
		mats: ReturnType<typeof matFor>[];
		onship: (seat: number) => void;
	}
	let { variant, watch, seats, mats, onship }: Props = $props();
	const { name, isBot, online, avatar } = $derived(watch);
	const pub = $derived(watch.pub);
	const status = (s: number) => (pub ? oppStatus(pub, s, watch.waiting) : null);
	/** A seat is on turn only when the table waits on it alone. */
	const onTurn = (s: number) => watch.waiting.length === 1 && watch.waiting[0] === s;
</script>

{#if variant === 'rail'}
	<div class="flex flex-col gap-2" data-tut="rivals">
		{#each seats as s (s)}
			{@const p = panelOf(mats[s], new Set(['claimed']))}
			<div data-mat-seat={s} data-tut="seat-{s}">
				<SeatPanel
					compact
					{...p}
					stats={p.stats.map((st) => (st.label === 'shipParts' ? { ...st, label: 'parts' } : st))}
					portrait={paint.shipPawn(s)}
					name={name(s)}
					bot={isBot(s)}
					online={isBot(s) || online(s)}
					turn={onTurn(s)}
					last={status(s) ?? (pub ? lastLine(pub.events, s) : null)}
					onshow={() => onship(s)}
				/>
			</div>
		{/each}
	</div>
{:else}
	<ul
		class="flex gap-2 overflow-x-auto px-2 pt-2 text-ink"
		aria-label="The other players"
		data-tut="rivals"
	>
		{#each seats as s (s)}
			<li data-mat-seat={s} data-tut="seat-{s}">
				<OpponentMat
					variant="mini"
					mat={mats[s]}
					name={name(s)}
					avatar={avatar(s)}
					bot={isBot(s)}
					online={isBot(s) || online(s)}
					turn={onTurn(s)}
					onclick={() => onship(s)}
				/>
			</li>
		{/each}
	</ul>
{/if}
