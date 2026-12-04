<!-- Confirm and cancel for the drafted move, always in the prompt's same spot. -->
<script lang="ts">
	import StagedActions from '#lib/design/StagedActions.svelte';
	import type { Planner } from '../turn/planner.svelte.js';

	let { p }: { p: Planner } = $props();
	/** A march of two moves is taken back one at a time. */
	const stepped = $derived(p.draft?.type === 'march' && p.moves.length > 1);
</script>

<StagedActions
	label={p.move?.confirm ?? 'Confirm'}
	disabled={p.busy || (!!p.spending && p.spending.supporters.length !== p.spendCost)}
	onconfirm={() => p.draft && p.send(p.draft)}
	onundo={stepped ? p.undoStep : p.cancel}
	undo={stepped ? 'undo' : 'cancel'}
/>
