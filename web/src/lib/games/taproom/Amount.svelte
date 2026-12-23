<!-- A number with the picture of what it counts: Thalers, Beer or points. -->
<script lang="ts">
	import Sym from '#lib/design/Sym.svelte';
	import { TS } from './symbols.js';

	interface Props {
		of: 'thaler' | 'beer' | 'point';
		n: number | string;
		/** The picture's edge in px; the number follows it. */
		size?: number;
	}
	let { of, n, size = 18 }: Props = $props();
</script>

<span class="amount num" style="font-size: {size * 0.82}px">
	<Sym set={TS} {of} {size} />{n}<span class="sr-only">
		&nbsp;{TS.of[of].name[n === 1 ? 0 : 1]}
	</span>
</span>

<style>
	.amount {
		display: inline-flex;
		flex: none;
		align-items: center;
		gap: 0.15em;
		font-weight: 800;
		line-height: 1;
		white-space: nowrap;
	}
</style>
