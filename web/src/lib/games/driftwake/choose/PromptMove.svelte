<!-- The prompt's buttons (`turn/bar.ts`). Escape takes back the move in hand, or closes. -->
<script lang="ts">
	import PromptAction from '#lib/design/PromptAction.svelte';
	import { tooltip } from '#lib/design/tooltip.js';
	import { TILE_HELP } from '../explain.js';
	import type { BarButton } from '../turn/bar.js';
	import type { Planner } from '../turn/planner.svelte.js';

	let { plan, busy }: { plan: Planner; busy: boolean } = $props();

	const help = (b: BarButton) =>
		b.label === 'Stay at base' ? TILE_HELP.base : b.do === 'compose' ? TILE_HELP.terms : null;

	function onkeydown(e: KeyboardEvent) {
		const back = plan.bar.find((b) => b.do === 'undo' || b.do === 'close');
		if (e.key !== 'Escape' || !back || e.defaultPrevented) return;
		const t = e.target as HTMLElement | null;
		if (t?.closest('input, textarea, select, [contenteditable], dialog')) return;
		e.preventDefault();
		plan.act(back);
	}
</script>

<svelte:window {onkeydown} />

{#each plan.bar as b (b.label)}
	<span class="flex" {@attach tooltip(help(b))}>
		<PromptAction
			label={b.label}
			quiet={b.quiet}
			disabled={busy || b.off}
			onclick={() => plan.act(b)}
		/>
	</span>
{/each}
