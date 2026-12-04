<!-- Unfinished games, to get back to or forget. -->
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
		class="panel mt-4 flex items-center gap-3 border-accent/40 bg-accent-soft p-3 pl-4 text-left"
	>
		<div class="min-w-0 flex-1">
			<p class="text-sm font-semibold">
				Your {gameName(r.game)}{r.practice ? ' practice' : ''} game is still going
			</p>
			<p class="text-sm text-ink-soft">
				Table <span class="font-mono font-semibold tracking-wider">{r.code}</span>
			</p>
		</div>
		{#if onForget}
			<button class="btn-ghost btn-sm h-11" onclick={() => onForget(r.code)}>Forget</button>
		{/if}
		<a
			class="btn-accent btn-sm h-11"
			href="/room?{r.practice ? 'practice=1&' : ''}code={r.code}&game={r.game}"
		>
			Rejoin
		</a>
	</div>
{/each}
