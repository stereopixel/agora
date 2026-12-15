<!-- Unfinished games, to get back to or forget, on the hero's night band. -->
<script lang="ts">
	import type { Ongoing } from '../Home.svelte';

	interface Props {
		ongoing: Ongoing[];
		gameName: (id: string) => string;
		onForget?: (code: string) => void;
	}
	let { ongoing, gameName, onForget }: Props = $props();
</script>

{#each ongoing as r (r.code)}
	<div
		class="flex items-center gap-2 rounded-2xl bg-night-2 py-1.5 pr-1.5 pl-4 ring-1 ring-night-line"
	>
		<p class="min-w-0 flex-1 text-[0.9375rem]">
			Your <b>{gameName(r.game)}</b>{r.practice ? ' practice' : ''} game is still going
			<span class="sr-only">(table {r.code})</span>
		</p>
		{#if onForget}
			<button
				class="btn btn-sm h-10 text-on-night-soft hover:text-on-night"
				onclick={() => onForget(r.code)}
			>
				Forget
			</button>
		{/if}
		<a
			class="btn btn-sm h-10 bg-night-accent text-night-accent-ink hover:opacity-90"
			href="/room?{r.practice ? 'practice=1&' : ''}code={r.code}&game={r.game}"
		>
			Rejoin
		</a>
	</div>
{/each}
