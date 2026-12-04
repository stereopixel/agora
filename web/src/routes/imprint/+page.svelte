<script lang="ts">
	import { runtimeConfig } from '#lib/config.js';
	import LegalPage from '#lib/screens/LegalPage.svelte';
	import Operator from '#lib/screens/Operator.svelte';

	const operator = runtimeConfig().operator;
</script>

<LegalPage title="Imprint">
	<h2>Who runs this site</h2>
	<Operator {operator} />
	<h2>Contact</h2>
	<p>
		Email is the quickest way to reach us, for anything from a bug to a question about your data.
		{#if operator.email}<a href="mailto:{operator.email}">{operator.email}</a>{/if}
	</p>
	<h2>Games</h2>
	<p>
		The games here are written for this site, with their own names, maps, rules text and art. Hearts
		is a traditional card game.
	</p>
</LegalPage>
