<!-- A deck beside the Dispatch (M16): painted guild-crest card back stack with `num` count. -->
<script lang="ts">
	import { tooltip } from '#lib/design/tooltip.js';
	import { paint } from './paint.js';

	let { n, label, help }: { n: number; label: string; help?: string } = $props();
</script>

<span
	class="flex flex-col items-center gap-1"
	role="img"
	aria-label="{n} {label} in the deck"
	{@attach tooltip(help)}
>
	<span class="pile relative grid aspect-[2/3] place-items-center overflow-hidden rounded-md">
		<img src={paint.cardBack()} alt="" class="absolute inset-0 size-full object-cover opacity-85" />
		<span class="count num relative z-10">{n}</span>
	</span>
	<span class="label text-xs capitalize">{label}</span>
</span>

<style>
	.pile {
		width: var(--pile-w, 2.5rem);
		background: var(--dw-space);
		border: 1.5px solid color-mix(in srgb, var(--dw-prestige) 65%, transparent);
		box-shadow:
			3px 3px 0 -1px var(--dw-space),
			3px 3px 0 0 color-mix(in srgb, var(--dw-prestige) 50%, transparent);
	}
	.count {
		padding: 0.05rem 0.3rem;
		border-radius: 0.3rem;
		background: rgb(12 18 32 / 0.85);
		color: #fff;
		font-size: 0.85rem;
	}
	.label {
		color: var(--on-plate-soft, var(--on-table));
	}
</style>
