<!-- Opens a ship: its modules by name where there is room, then everything. -->
<script lang="ts">
	import { MAKER_COLOR, moduleDef } from '../data.js';

	interface Props {
		modules: number[];
		label: string;
		onclick: () => void;
	}
	let { modules, label, onclick }: Props = $props();
</script>

<button
	type="button"
	class="btn-secondary ml-auto flex min-h-11 flex-wrap items-center gap-1 px-2 py-1 text-left text-xs"
	class:w-full={modules.length}
	aria-label={label}
	{onclick}
>
	{#each modules as id (id)}
		{@const m = moduleDef(id)}
		<span class="mod rounded px-1.5 py-0.5 max-xl:hidden" style:--tone={MAKER_COLOR[m.maker]}>
			{m.name}
		</span>
	{/each}
	<span class="ml-auto font-semibold">Ship ›</span>
</button>

<style>
	.mod {
		background: var(--surface-2);
		border-left: 3px solid var(--tone);
	}
</style>
