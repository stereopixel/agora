<!-- A price or balance in coins. -->
<script lang="ts">
	import Coin from './Coin.svelte';

	let { coins, class: klass = '' }: { coins: number; class?: string } = $props();
</script>

<span class="inline-flex items-center gap-1.5 font-bold tabular-nums {klass}">
	<Coin size="1.05em" />{coins.toLocaleString()}<span class="sr-only"> coins</span>
</span>
