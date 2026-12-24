<!-- What each habitat gives with 0 to 5 birds in it. -->
<script lang="ts">
	import { HABITATS } from '#lib/engine/hedgerow.js';
	import { oneMore, RULES } from './data.js';
	import Sign from './Sign.svelte';
	import type { Sign as SignId } from './symbols.js';
	import { HABITAT_NAME } from './text.js';

	const GETS: SignId[] = ['die', 'egg', 'card'];
</script>

<table class="num">
	<thead>
		<tr>
			<th>Birds there</th>
			{#each RULES.yields[0] as _, n (n)}<th>{n}</th>{/each}
		</tr>
	</thead>
	<tbody>
		{#each HABITATS as h, i (h)}
			<tr>
				<th><Sign of={h} /> {HABITAT_NAME[h]} <Sign of={GETS[i]} /></th>
				{#each RULES.yields[i] as y, n (n)}<td>{y}{oneMore(n) ? '+' : ''}</td>{/each}
			</tr>
		{/each}
	</tbody>
</table>

<style>
	table {
		border-collapse: collapse;
		font-size: 0.9rem;
	}
	th {
		text-align: left;
		white-space: nowrap;
	}
	th,
	td {
		border-bottom: 1px solid var(--line);
		padding: 0.3rem 0.45rem;
	}
	td {
		font-weight: 750;
		text-align: center;
	}
</style>
