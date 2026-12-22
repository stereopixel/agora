<!--
	A table's stage: the game's own setting to every edge, with what floats on it (a status card
	along the top, kept updates, the prompt along the bottom beside a column mat) measured so the
	board is fitted clear of it. Its box is the table's `data-board`: nothing here changes its size.
-->
<script lang="ts" module>
	import type { KeepOut } from '#lib/games/fit.js';
	export interface StageRoom {
		/** The stage in CSS pixels. */
		w: number;
		h: number;
		/** Where something floats over the setting. */
		keep: KeepOut[];
		/** The room taken along the top and the bottom, for a stage that lays out in HTML. */
		top: number;
		bottom: number;
	}
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import { prefs } from '#lib/prefs.svelte.js';
	import type { News } from '#lib/games/news.svelte.js';
	import NewsSlot from './NewsSlot.svelte';
	import UnderBoard from './UnderBoard.svelte';

	interface Props {
		/** The board or the table's middle, filling the stage. */
		children: Snippet<[StageRoom]>;
		/** A status card floating along the top; `statusWidth` is its CSS width. */
		status?: Snippet;
		statusWidth?: string;
		/** The prompt along the bottom, when your mat is a column beside the board. */
		prompt?: Snippet;
		/**
		 * Transient floating tray anchored above `prompt` (multi-option choices, decisions,
		 * composers). Decoupled from `promptH` / `room.bottom` so opening it never resizes the
		 * board or spawns scrollbars.
		 */
		tray?: Snippet;
		/**
		 * A see-through panel over the board's edge (`Dock`): it places itself in the stage, and
		 * like `tray` it never resizes the board.
		 */
		dock?: Snippet;
		news: News;
		/** Beats over the middle. */
		over?: Snippet;
		/** The table's effects (`FxLayer contained`): over the board, under what floats on it. */
		fx?: Snippet;
		class?: string;
	}
	let {
		children,
		status,
		statusWidth = 'max-content',
		prompt,
		tray,
		dock,
		news,
		over,
		fx,
		class: klass = ''
	}: Props = $props();

	let w = $state(0);
	let h = $state(0);
	let statusW = $state(0);
	let statusH = $state(0);
	let promptH = $state(0);
	let newsW = $state(0);
	let newsH = $state(0);
	const lift = $derived(prompt ? promptH : 0);
	const top = $derived(status && statusH ? statusH + 8 : 0);
	const kept = $derived(prefs.keepNews && newsH ? newsH + 14 : 0);
	const keep = $derived<KeepOut[]>([
		...(top ? [{ x: (w - statusW) / 2, y: 0, w: statusW, h: top }] : []),
		...(lift ? [{ x: 0, y: h - lift, w, h: lift }] : []),
		...(kept ? [{ x: (w - newsW) / 2, y: h - lift - kept, w: newsW, h: kept }] : [])
	]);
</script>

<div
	data-board
	class="relative min-h-40 flex-1 overflow-hidden {klass}"
	bind:clientWidth={w}
	bind:clientHeight={h}
>
	<div class="absolute inset-0">{@render children({ w, h, keep, top, bottom: lift + kept })}</div>
	{#if status}
		<div
			class="status"
			style:width={statusWidth}
			bind:offsetWidth={statusW}
			bind:offsetHeight={statusH}
		>
			{@render status()}
		</div>
	{/if}
	{#if over}
		<div class="pointer-events-none absolute inset-x-0 top-0" style:bottom="{lift + kept}px">
			{@render over()}
		</div>
	{/if}
	<!-- over the board and the beats in its middle, under the cards and the prompt (z-10) -->
	{#if fx}
		<div class="pointer-events-none absolute inset-0">{@render fx()}</div>
	{/if}
	{#if prefs.keepNews}
		<div class="pointer-events-none absolute inset-x-0 top-0" style:bottom="{lift}px">
			<div class="pointer-events-auto">
				<NewsSlot {news} bind:width={newsW} bind:height={newsH} />
			</div>
		</div>
	{/if}
	{#if tray}
		<div
			data-stage-tray
			class="pointer-events-none absolute inset-x-0 z-20 flex justify-center px-3"
			style:bottom="{lift + 8}px"
		>
			<div class="pointer-events-auto w-full max-w-2xl">
				{@render tray()}
			</div>
		</div>
	{/if}
	{#if dock}
		<div data-stage-dock class="pointer-events-none absolute inset-0 z-20">{@render dock()}</div>
	{/if}
	{#if prompt}
		<div class="absolute inset-x-0 bottom-0 z-10" bind:offsetHeight={promptH}>
			<UnderBoard>{@render prompt()}</UnderBoard>
		</div>
	{/if}
</div>

<style>
	/* only what the card draws takes taps; the board shows (and pans) round it */
	.status {
		pointer-events: none;
		position: absolute;
		top: 8px;
		left: 50%;
		z-index: 10;
		max-width: calc(100% - 16px);
		translate: -50% 0;
	}
	.status > :global(*) {
		pointer-events: auto;
	}
</style>
