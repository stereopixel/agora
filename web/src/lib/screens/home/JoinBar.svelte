<!-- The two things people come to do, on the hero's night band: join with a code, or open a table. -->
<script lang="ts">
	import Icon from '#lib/design/Icon.svelte';
	import { CODE_LENGTH, isValidCode, normalizeCode } from '#lib/net/room-code.js';

	interface Props {
		onJoin: (code: string) => void;
		onHost: () => void;
		onPractice: () => void;
	}
	let { onJoin, onHost, onPractice }: Props = $props();

	let code = $state('');
	let touched = $state(false);
	const valid = $derived(isValidCode(code));

	function join(e: SubmitEvent) {
		e.preventDefault();
		touched = true;
		if (valid) onJoin(code);
	}
</script>

<div class="mt-7 grid max-w-md gap-2.5">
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
	<div class="flex flex-wrap gap-2">
		<button class="night-btn" onclick={onHost}><Icon name="plus" size={19} /> Host a table</button>
		<button class="night-btn" onclick={onPractice}>
			<Icon name="bot" size={19} /> Play with bots
		</button>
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
		color: var(--on-night);
		font-weight: 600;
		transition: background 0.15s;
	}
	.night-btn:hover {
		background: var(--night-2);
	}
</style>
