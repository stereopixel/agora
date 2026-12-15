<!-- A price in coins, as a chip on a tile or plain in text. -->
<script lang="ts">
	import Coin from './Coin.svelte';

	let {
		coins,
		chip = false,
		class: klass = ''
	}: { coins: number; chip?: boolean; class?: string } = $props();
</script>

<span
	class="inline-flex items-center gap-1 font-bold tabular-nums {chip
		? 'rounded-full bg-night/80 px-2 py-0.5 text-sm text-on-night backdrop-blur-sm'
		: ''} {klass}"
>
	<Coin size={chip ? 15 : 16} />{coins.toLocaleString()}<span class="sr-only"> coins</span>
</span>
