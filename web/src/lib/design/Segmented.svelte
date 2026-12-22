<!--
	A row of mutually exclusive choices with a sliding highlight. `radio` for a setting (a
	radiogroup), `tabs` to switch panels (a tablist; label panels with `tabId(value)`).
	Arrow keys move between options.
-->
<script lang="ts" generics="T extends string | number">
	import Icon, { type IconName } from './Icon.svelte';

	interface Option {
		value: T;
		label: string;
		/** Stands in for the word where three or more options get too narrow to read. */
		icon?: IconName;
		disabled?: boolean;
	}
	interface Props {
		options: Option[];
		value: T;
		kind?: 'radio' | 'tabs';
		label: string;
		/** `table`: translucent, on a game table. */
		tone?: 'surface' | 'table';
		class?: string;
		onchange?: (value: T) => void;
	}
	let {
		options,
		value = $bindable(),
		kind = 'radio',
		label,
		tone = 'surface',
		class: klass = '',
		onchange
	}: Props = $props();

	function select(v: T, disabled?: boolean) {
		if (disabled) return;
		value = v;
		onchange?.(v);
	}

	const index = $derived(
		Math.max(
			0,
			options.findIndex((o) => o.value === value)
		)
	);
	const tight = $derived(options.length > 2 && options.every((o) => o.icon));
	let buttons: HTMLButtonElement[] = $state([]);

	function key(e: KeyboardEvent) {
		const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
		if (!d) return;
		e.preventDefault();
		for (let step = 1; step <= options.length; step++) {
			const i = (index + d * step + options.length) % options.length;
			if (!options[i].disabled) {
				select(options[i].value);
				buttons[i]?.focus();
				return;
			}
		}
	}
</script>

<div
	class="seg relative grid rounded-xl p-1 {tone === 'table'
		? 'bg-black/25'
		: 'zine bg-sunken'} {klass}"
	class:tight
	style="grid-template-columns: repeat({options.length}, minmax(0, 1fr)); --i: {index}; --n: {options.length}"
	role={kind === 'tabs' ? 'tablist' : 'radiogroup'}
	aria-label={label}
	tabindex="-1"
	onkeydown={key}
>
	<span
		class="thumb pointer-events-none absolute inset-y-1 left-1 rounded-lg {tone === 'table'
			? 'bg-white/15'
			: 'zine-thumb bg-surface'}"
		aria-hidden="true"
	></span>
	{#each options as o, i (o.value)}
		<button
			type="button"
			bind:this={buttons[i]}
			disabled={o.disabled}
			class="relative z-10 h-11 truncate rounded-lg {options.length > 3
				? 'px-1'
				: 'px-3'} text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 {o.value ===
			value
				? tone === 'table'
					? 'text-on-table'
					: 'text-ink'
				: tone === 'table'
					? 'text-on-table-soft hover:text-on-table'
					: 'text-ink-soft hover:text-ink'}"
			role={kind === 'tabs' ? 'tab' : 'radio'}
			aria-checked={kind === 'radio' ? o.value === value : undefined}
			aria-selected={kind === 'tabs' ? o.value === value : undefined}
			tabindex={o.value === value ? 0 : -1}
			onclick={() => select(o.value, o.disabled)}
		>
			{#if tight && o.icon}<span class="glyph" aria-hidden="true">
					<Icon name={o.icon} size={18} />
				</span>{/if}
			<span class="word">{o.label}</span>
		</button>
	{/each}
</div>

<style>
	.tight {
		container-type: inline-size;
	}
	.glyph {
		display: none;
	}
	@container (max-width: 18rem) {
		.tight button {
			padding-inline: 0.125rem;
			font-size: 0.75rem;
		}
	}
	@container (max-width: 14rem) {
		.glyph {
			display: flex;
			justify-content: center;
		}
		.word {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
		}
	}
	/* the zine: a ruled well, the chosen one a card on its hard shadow (`--ui-*`) */
	.zine {
		border: var(--ui-tag-w) solid var(--ui-line);
		border-radius: var(--ui-radius-lg);
	}
	.zine-thumb {
		border: var(--ui-w) solid var(--ui-line);
		border-radius: var(--ui-radius);
		box-shadow: var(--ui-shadow);
	}
	.thumb {
		width: calc((100% - 0.5rem) / var(--n));
		transform: translateX(calc(var(--i) * 100%));
		transition: transform 0.25s var(--ease-out);
	}
</style>
