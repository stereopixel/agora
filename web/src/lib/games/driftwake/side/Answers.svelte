<!-- The bar's buttons: the planner's answers, in their order. -->
<script lang="ts">
	import PromptAction from '#lib/design/PromptAction.svelte';
	import type { BarButton } from '../turn/bar.js';
	import type { Planner } from '../turn/planner.svelte.js';

	let { plan, busy, wide }: { plan: Planner; busy: boolean; wide: boolean } = $props();
	const tut = (b: BarButton) =>
		b.do === 'send' || b.do === 'press'
			? `btn-${b.action.type === 'pass' ? 'done' : b.action.type}`
			: b.do === 'propose'
				? 'send-propose'
				: b.do;
	function onkeydown(e: KeyboardEvent) {
		if (e.key !== 'Escape' || e.defaultPrevented) return;
		if (!plan.draft && !plan.subject && plan.bar[0]?.do !== 'undo') return;
		if ((e.target as HTMLElement | null)?.closest('input, textarea, select, dialog')) return;
		e.preventDefault();
		plan.undo();
	}
</script>

<svelte:window {onkeydown} />

{#if plan.bar.length || !wide}
	<div class="flex min-h-11 shrink-0 flex-wrap items-center justify-end gap-2 pe-1.5">
		{#each plan.bar as b (b.label)}
			<PromptAction
				label={wide ? b.label : (b.short ?? b.label)}
				quiet={b.quiet}
				big={b.big && wide}
				disabled={busy || b.off}
				tut={tut(b)}
				onclick={() => plan.act(b)}
			/>
		{/each}
	</div>
{/if}
