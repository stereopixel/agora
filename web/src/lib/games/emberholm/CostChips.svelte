<!--
	Emberholm adapter over shared `design/CostChips`: maps resource/commodity `Counts` into
	`CostToken[]` with painted images, terrain colour rings, and lacking-resource feedback.
	Automatically groups 4+ card costs (e.g. City: 2× Grain, 3× Ore) so tiles never overflow.
-->
<script lang="ts" module>
	import { GOOD_NAMES, type Counts } from '#lib/engine/emberholm.js';
	import type { CostToken } from '#lib/design/CostChips.svelte';
	import { GOOD_VARS } from './art.js';
	import { paint } from './paint.js';

	export function costTokens(cost: readonly number[], have: Counts, artRoot: string): CostToken[] {
		const out: CostToken[] = [];
		for (let r = 0; r < cost.length; r++) {
			const need = cost[r] ?? 0;
			if (!need) continue;
			out.push({
				id: `g${r}`,
				img: paint.res(artRoot, r),
				label: GOOD_NAMES[r] ?? `good ${r}`,
				need,
				have: have[r] ?? 0,
				tone: `var(${GOOD_VARS[r]})`
			});
		}
		return out;
	}
</script>

<script lang="ts">
	import SharedCostChips from '#lib/design/CostChips.svelte';
	import { countsText } from '#lib/engine/emberholm.js';
	import { useArt } from '#lib/skins/art.js';

	interface Props {
		cost: readonly number[];
		dense?: boolean;
		have: Counts;
		groupAt?: number;
		class?: string;
	}
	let { cost, dense = false, have, groupAt = 3, class: klass = '' }: Props = $props();
	const art = useArt('emberholm');
	const tokens = $derived(costTokens(cost, have, art()));
</script>

<SharedCostChips
	{tokens}
	{dense}
	{groupAt}
	label="costs {countsText(cost as Counts)}"
	class={klass}
/>
