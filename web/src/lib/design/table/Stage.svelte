<!--
	A table's stage: the game's own setting to every edge, with what floats on it. Kept updates along
	the bottom are measured, so the board is fitted clear of them; nothing else here changes its size.
	Its box is the table's `data-board`.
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

	interface Props {
		/** The board or the table's middle, filling the stage. */
		children: Snippet<[StageRoom]>;
		/** A floating tray over the board's foot (choices, decisions). Opening it never resizes the board. */
		tray?: Snippet;
		/**
		 * A see-through panel over the board's edge (`MarginDock`): it places itself in the stage, and
		 * like `tray` it never resizes the board.
		 */
		dock?: Snippet;
		news: News;
		/** Beats over the middle. */
		over?: Snippet;
		class?: string;
	}
	let { children, tray, dock, news, over, class: klass = '' }: Props = $props();

	let w = $state(0);
	let h = $state(0);
	let newsW = $state(0);
	let newsH = $state(0);
	const kept = $derived(prefs.keepNews && newsH ? newsH + 14 : 0);
	const keep = $derived<KeepOut[]>(
		kept ? [{ x: (w - newsW) / 2, y: h - kept, w: newsW, h: kept }] : []
	);
</script>

<div
	data-board
	class="relative min-h-40 flex-1 overflow-hidden {klass}"
	bind:clientWidth={w}
	bind:clientHeight={h}
>
	<div class="absolute inset-0">{@render children({ w, h, keep, top: 0, bottom: kept })}</div>
	{#if over}
		<div class="pointer-events-none absolute inset-x-0 top-0" style:bottom="{kept}px">
			{@render over()}
		</div>
	{/if}
	{#if prefs.keepNews}
		<div class="pointer-events-none absolute inset-0">
			<div class="pointer-events-auto">
				<NewsSlot {news} bind:width={newsW} bind:height={newsH} />
			</div>
		</div>
	{/if}
	{#if tray}
		<div
			data-stage-tray
			class="pointer-events-none absolute inset-x-0 bottom-2 z-20 flex justify-center px-3"
		>
			<div class="pointer-events-auto w-full max-w-2xl">
				{@render tray()}
			</div>
		</div>
	{/if}
	{#if dock}
		<div data-stage-dock class="pointer-events-none absolute inset-0 z-20">{@render dock()}</div>
	{/if}
</div>
