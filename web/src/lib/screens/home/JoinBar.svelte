<!-- The two things people come to do: join with a code, or open a table of their own. -->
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

<div class="panel mx-auto max-w-md p-3 shadow-float lg:max-w-3xl">
	<div class="flex flex-col gap-3 lg:flex-row lg:items-center">
		<form class="flex flex-1 gap-2" onsubmit={join} novalidate>
			<label class="sr-only" for="code">Table code</label>
			<input
				id="code"
				class="field h-13 min-w-0 flex-1 rounded-2xl text-center font-mono text-xl font-semibold tracking-[0.35em] uppercase placeholder:tracking-[0.35em] {touched &&
				!valid
					? 'border-danger'
					: ''}"
				placeholder="CODE"
				autocomplete="off"
				autocapitalize="characters"
				spellcheck="false"
				maxlength={CODE_LENGTH + 2}
				aria-invalid={touched && !valid}
				aria-describedby="code-help"
				value={code}
				oninput={(e) => (code = normalizeCode(e.currentTarget.value).slice(0, CODE_LENGTH))}
			/>
			<button class="btn-secondary btn-lg" type="submit">Join</button>
		</form>
		<div class="flex items-center gap-3 text-sm text-ink-soft">
			<span class="h-px flex-1 bg-line lg:hidden"></span>or<span
				class="h-px flex-1 bg-line lg:hidden"
			></span>
		</div>
		<div class="grid grid-cols-[1fr_auto] gap-2">
			<button class="btn-primary btn-lg" onclick={onHost}>
				<Icon name="plus" size={20} /> Host a table
			</button>
			<button
				class="btn-secondary btn-lg px-5"
				onclick={onPractice}
				title="Play against bots, right here"
			>
				<Icon name="bot" size={20} /> Practice
			</button>
		</div>
	</div>
	<p id="code-help" class="mt-2 text-sm text-danger empty:hidden" aria-live="polite">
		{#if touched && !valid}Codes are {CODE_LENGTH} letters or digits, like K7QXM.{/if}
	</p>
</div>
