<!--
	Where kept updates sit: along the bottom of a board's background (`NewsStack`), reporting its
	size so the board is fitted clear of it. Its parent is positioned.
-->
<script lang="ts">
	import NewsStack from './NewsStack.svelte';
	import type { News } from '#lib/games/news.svelte.js';

	interface Props {
		news: News;
		/** Out: the slot's size, in CSS pixels. */
		width?: number;
		height?: number;
	}
	let { news, width = $bindable(0), height = $bindable(0) }: Props = $props();
</script>

<div class="news-slot" bind:offsetWidth={width} bind:offsetHeight={height}>
	<NewsStack {news} />
</div>

<style>
	.news-slot {
		position: absolute;
		bottom: 8px;
		left: 50%;
		z-index: 18;
		width: min(30rem, calc(100% - 16px));
		translate: -50% 0;
	}
</style>
