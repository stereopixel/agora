<!-- A deck beside the Dispatch: a small stack of backs with how many are left in it. -->
<script lang="ts">
	import { tooltip } from '#lib/design/tooltip.js';

	let { n, label, help }: { n: number; label: string; help?: string } = $props();
</script>

<span
	class="flex flex-col items-center gap-1"
	role="img"
	aria-label="{n} {label} in the deck"
	{@attach tooltip(help)}
>
	<span class="pile grid h-14 w-10 place-items-center rounded-md text-sm font-bold tabular-nums">
		{n}
	</span>
	<span class="text-xs capitalize">{label}</span>
</span>

<style>
	.pile {
		background: var(--dw-panel);
		border: 1.5px solid var(--dw-card);
		box-shadow:
			3px 3px 0 -1px var(--dw-panel),
			3px 3px 0 0 var(--dw-card);
		color: var(--on-table);
	}
</style>
