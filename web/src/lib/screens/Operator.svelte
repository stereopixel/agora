<!-- Who runs this site, from the deployment's settings (OPERATOR_* in `.env`). -->
<script lang="ts">
	import type { Operator } from '#lib/config.js';

	let { operator }: { operator: Operator } = $props();
	const missing = '(not set yet)';
</script>

<p>
	<strong>{operator.name || missing}</strong><br />
	{#each (operator.address || missing).split(/\n|;/) as line, i (i)}{line.trim()}<br />{/each}
	{#if operator.email}
		<a href="mailto:{operator.email}">{operator.email}</a>
	{:else}
		{missing}
	{/if}
</p>
