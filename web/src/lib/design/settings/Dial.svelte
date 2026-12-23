<!-- A loudness setting: what it covers, a slider, and how loud it is. All the way left is off. -->
<script lang="ts">
	interface Props {
		label: string;
		hint: string;
		value: number;
		disabled?: boolean;
		oninput: (v: number) => void;
		/** Let go of: a chance to play it at the new level. */
		onset?: () => void;
	}
	let { label, hint, value, disabled = false, oninput, onset }: Props = $props();
	const said = $derived(value === 0 ? 'Off' : `${Math.round(value * 100)}%`);
</script>

<label class="block pt-2 pb-1" class:opacity-50={disabled}>
	<span class="flex items-baseline gap-3">
		<span class="font-medium">{label}</span>
		<span class="min-w-0 flex-1 text-sm text-ink-soft">{hint}</span>
		<span class="font-mono text-sm font-semibold tabular-nums">{said}</span>
	</span>
	<input
		type="range"
		min="0"
		max="1"
		step="0.05"
		{disabled}
		{value}
		style="--at: {value * 100}%"
		aria-valuetext={said}
		oninput={(e) => oninput(Number(e.currentTarget.value))}
		onchange={onset}
	/>
</label>

<style>
	input {
		appearance: none;
		display: block;
		width: 100%;
		height: 2.25rem;
		background: none;
		cursor: pointer;
	}
	input:disabled {
		cursor: not-allowed;
	}
	input::-webkit-slider-runnable-track {
		height: 0.75rem;
		border: var(--ui-w) solid var(--ui-line);
		border-radius: 99px;
		background: linear-gradient(
			90deg,
			var(--accent) calc(var(--at)),
			var(--sunken) calc(var(--at))
		);
	}
	input::-moz-range-track {
		height: 0.5rem;
		border: var(--ui-w) solid var(--ui-line);
		border-radius: 99px;
		background: linear-gradient(
			90deg,
			var(--accent) calc(var(--at)),
			var(--sunken) calc(var(--at))
		);
	}
	input::-webkit-slider-thumb {
		appearance: none;
		width: 1.5rem;
		height: 1.5rem;
		margin-top: -0.5rem;
		border: var(--ui-w) solid var(--ui-line);
		border-radius: var(--ui-radius);
		background: var(--surface);
		box-shadow: var(--ui-shadow);
	}
	input::-moz-range-thumb {
		width: 1.25rem;
		height: 1.25rem;
		border: var(--ui-w) solid var(--ui-line);
		border-radius: var(--ui-radius);
		background: var(--surface);
		box-shadow: var(--ui-shadow);
	}
</style>
