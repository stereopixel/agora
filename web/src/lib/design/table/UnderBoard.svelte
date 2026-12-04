<!-- The prompt's place under the board, when your mat is a column beside it. -->
<script lang="ts">
	import type { Snippet } from 'svelte';

	let { children }: { children: Snippet } = $props();
</script>

<div class="mx-auto w-full max-w-[60rem] flex-none px-3 pt-2 pb-3">
	{@render children()}
</div>
