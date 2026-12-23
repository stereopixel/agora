<!--
	One of the Vagabond's items, or a crafted one: its painting, centred in a `size` box so layouts
	keep their room; its one-stroke drawing where the art set has none.
-->
<script lang="ts">
	import type { Item } from '#lib/engine/briarwood.js';
	import Sym from '#lib/design/Sym.svelte';
	import { BW, itemSymbol } from './symbols.js';

	let { item, size = 20 }: { item: Item; size?: number } = $props();
</script>

<Sym set={BW} of={itemSymbol(item)} {size} />
