<!--
	Settings' "Table style": at a table, see its room (the art and table theme) in a skin of your
	own instead of the one it was dressed in. Only for you: nobody else's table changes. Offers the
	free skins and the ones you own; hidden when there is nothing else to pick.
-->
<script lang="ts">
	import { SLOTS, skinsFor } from '#lib/skins/catalog.js';
	import { chooseView, tableNow, viewFor } from '#lib/skins/look.svelte.js';
	import { partName } from '#lib/skins/shop.js';
	import { owns } from '#lib/skins/resolve.js';

	const TABLE = '';
	const rows = $derived.by(() => {
		const game = tableNow.game;
		if (!game) return [];
		return SLOTS[game]
			.filter((sl) => sl.scope === 'room' && tableNow.dressed[sl.id])
			.map((sl) => {
				const dressed = tableNow.dressed[sl.id]!;
				const mine = skinsFor(game, sl.id).filter(
					(s) => s.id !== dressed.id && owns(s, tableNow.items)
				);
				const picked = viewFor(game)[sl.id];
				return {
					game,
					slot: sl,
					dressed,
					mine,
					value: mine.some((s) => s.id === picked) ? picked! : TABLE
				};
			})
			.filter((r) => r.mine.length > 0);
	});
</script>

{#each rows as r (r.slot.id)}
	<label class="grid gap-1 text-sm text-ink-soft">
		<span class="label">Table {partName(r.dressed).toLowerCase()}</span>
		<select
			class="field h-10 text-sm"
			value={r.value}
			onchange={(e) => chooseView(r.game, r.slot.id, e.currentTarget.value || null)}
		>
			<option value={TABLE}>As the table ({r.dressed.name})</option>
			{#each r.mine as s (s.id)}<option value={s.id}>{s.name}</option>{/each}
		</select>
		<span class="text-xs text-ink-faint">Only you see this; the others keep the table's.</span>
	</label>
{/each}
