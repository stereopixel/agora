<!-- Joining with a 5-letter table code, or jumping down to pick a game to play. -->
<script lang="ts">
	import Icon from '#lib/design/Icon.svelte';
	import { CODE_LENGTH, isValidCode, normalizeCode } from '#lib/net/room-code.js';

	interface Props {
		onJoin: (code: string) => void;
	}
	let { onJoin }: Props = $props();

	let code = $state('');
	let touched = $state(false);
	const valid = $derived(isValidCode(code));

	function join(e: SubmitEvent) {
		e.preventDefault();
		touched = true;
		if (valid) onJoin(code);
	}
</script>

<div class="mt-7 grid max-w-md gap-3">
	<form class="flex gap-2" onsubmit={join} novalidate>
		<label class="sr-only" for="code">Table code</label>
		<input
			id="code"
			class="h-13 min-w-0 flex-1 rounded-xl border bg-night-2 px-4 font-mono text-lg font-semibold tracking-[0.3em] text-on-night uppercase placeholder:font-sans placeholder:text-base placeholder:font-medium placeholder:tracking-normal placeholder:text-on-night-soft placeholder:normal-case focus:border-night-accent focus:outline-none {touched &&
			!valid
				? 'border-danger'
				: 'border-night-line'}"
			placeholder="Have a code? Type it here"
			autocomplete="off"
			autocapitalize="characters"
			spellcheck="false"
			maxlength={CODE_LENGTH + 2}
			aria-invalid={touched && !valid}
			aria-describedby="code-help"
			value={code}
			oninput={(e) => (code = normalizeCode(e.currentTarget.value).slice(0, CODE_LENGTH))}
		/>
		<button class="btn btn-lg bg-night-accent text-night-accent-ink hover:opacity-90" type="submit">
			Join
		</button>
	</form>
	<p id="code-help" class="text-sm text-on-night-danger empty:hidden" aria-live="polite">
		{#if touched && !valid}Codes are {CODE_LENGTH} letters or digits, like K7QXM.{/if}
	</p>
	<div class="flex flex-wrap items-center gap-2">
		<a class="night-btn" href="#games">
			Browse games <Icon name="arrow-down" size={18} />
		</a>
	</div>
</div>

<style>
	.night-btn {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		height: 2.875rem;
		padding: 0 1.125rem;
		border-radius: 0.75rem;
		border: 1px solid var(--night-line);
		background: color-mix(in srgb, var(--night-2) 70%, transparent);
		color: var(--on-night);
		font-weight: 600;
		transition:
			background 0.15s,
			border-color 0.15s;
	}
	.night-btn:hover {
		background: var(--night-2);
		border-color: color-mix(in srgb, var(--on-night) 30%, transparent);
	}
</style>
