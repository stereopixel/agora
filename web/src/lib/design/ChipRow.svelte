<!--
	A row of filter chips that scrolls sideways on a phone instead of wrapping or cutting labels.
	One is pressed at a time. The shop and the profile's collection pick a game with it.
-->
<script lang="ts" generics="T extends string">
	interface Props {
		options: { value: T; label: string }[];
		value: T;
		/** What the row picks, for screen readers ("Game"). */
		label: string;
		onchange: (value: T) => void;
		class?: string;
	}
	let { options, value, label, onchange, class: klass = '' }: Props = $props();
</script>

<div
	class="-mx-4 flex max-w-[calc(100%+2rem)] gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:max-w-full sm:px-0 {klass}"
	role="group"
	aria-label={label}
>
	{#each options as o (o.value)}
		<button
			class="h-11 shrink-0 rounded-full px-4 text-sm font-semibold transition {value === o.value
				? 'bg-ink text-bg'
				: 'bg-surface-2 text-ink-soft hover:text-ink'}"
			aria-pressed={value === o.value}
			onclick={() => onchange(o.value)}
		>
			{o.label}
		</button>
	{/each}
</div>
