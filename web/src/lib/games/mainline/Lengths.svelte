<!-- What a route scores by its length: a row of slots and its points. -->
<script lang="ts">
	import { LENGTHS } from './reference.js';
</script>

<ul>
	{#each LENGTHS as l (l.len)}
		<li>
			<span class="slots" aria-hidden="true">
				{#each { length: l.len } as _, i (i)}<i></i>{/each}
			</span>
			<span class="sr-only">{l.len} {l.len === 1 ? 'space' : 'spaces'}</span>
			<b class="num">{l.points}</b>
		</li>
	{/each}
</ul>

<style>
	ul {
		display: grid;
		max-width: 22rem;
		gap: 0.35rem;
		padding: 0;
		list-style: none;
	}
	li {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		border-radius: 0.5rem;
		background: var(--surface-2);
		padding: 0.35rem 0.7rem;
	}
	.slots {
		display: flex;
		gap: 3px;
	}
	i {
		width: 1.5rem;
		height: 0.75rem;
		border: 2.5px solid var(--ml-red);
		border-radius: 3px;
		background: var(--ml-paper);
	}
	b {
		font-size: 1.1rem;
	}
</style>
