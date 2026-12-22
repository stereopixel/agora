<!-- The table pass: join a table with its 5-letter code. -->
<script lang="ts">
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

<form class="panel flex max-w-lg flex-col gap-3 p-4" onsubmit={join} novalidate>
	<p class="flex items-center justify-between gap-2 border-b border-dashed border-line-strong pb-2">
		<span class="stamp">Admit one · table pass</span>
		<span class="stamp text-good">Instant seat</span>
	</p>
	<div class="flex flex-col gap-2.5 sm:flex-row sm:items-center">
		<label class="sr-only" for="code">Table code</label>
		<input
			id="code"
			class="field min-w-0 bg-bg sm:flex-1 font-mono font-bold tracking-[0.3em] uppercase placeholder:font-sans placeholder:font-medium placeholder:tracking-normal placeholder:normal-case {touched &&
			!valid
				? 'border-danger'
				: ''}"
			placeholder="Table code, like K7QXM"
			autocomplete="off"
			autocapitalize="characters"
			spellcheck="false"
			maxlength={CODE_LENGTH + 2}
			aria-invalid={touched && !valid}
			aria-describedby="code-help"
			value={code}
			oninput={(e) => (code = normalizeCode(e.currentTarget.value).slice(0, CODE_LENGTH))}
		/>
		<button class="btn-accent shrink-0" type="submit">Sit at table</button>
	</div>
	<p id="code-help" class="text-sm font-semibold text-danger empty:hidden" aria-live="polite">
		{#if touched && !valid}Codes are {CODE_LENGTH} letters or digits, like K7QXM.{/if}
	</p>
</form>
