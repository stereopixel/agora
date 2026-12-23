<!-- The host's say over who can sit down: a password for the table, and a lock on new arrivals. -->
<script lang="ts">
	import Icon from '#lib/design/Icon.svelte';
	import Switch from '#lib/design/Switch.svelte';
	import { makePassword } from '#lib/net/room-code.js';
	import { MAX_PASSWORD } from '#lib/protocol/messages.js';

	interface Props {
		isPrivate: boolean;
		password: string | null;
		locked: boolean;
		onPassword?: (password: string | null) => void;
		onLock?: (on: boolean) => void;
	}
	let { isPrivate, password, locked, onPassword, onLock }: Props = $props();

	let draft = $state('');
	$effect(() => {
		draft = password ?? '';
	});
	/** Sets what's typed; an empty box goes back to the password in use. */
	function set() {
		const clean = draft.trim();
		if (clean) onPassword?.(clean);
		else draft = password ?? '';
	}
	const fresh = () => onPassword?.((draft = makePassword()));
</script>

<section class="panel p-5" aria-labelledby="access-title">
	<h2 id="access-title" class="font-brand text-xl font-extrabold">Who can join</h2>
	<div class="mt-3 grid gap-3">
		{#if onPassword}
			<div>
				<Switch
					checked={isPrivate}
					label="Private table"
					hint="Asks for a password from anyone who only has the code."
					onchange={(on) => (on ? fresh() : onPassword(null))}
				/>
				{#if isPrivate}
					<div class="mt-2.5 flex items-center gap-2">
						<label class="sr-only" for="lobby-password">Table password</label>
						<input
							id="lobby-password"
							class="field h-11 min-w-0 flex-1 font-mono text-sm"
							maxlength={MAX_PASSWORD}
							autocomplete="off"
							spellcheck="false"
							bind:value={draft}
							onblur={set}
							onkeydown={(e) => {
								if (e.key !== 'Enter') return;
								e.preventDefault();
								set();
							}}
						/>
						<button type="button" class="btn-secondary btn-sm h-11 shrink-0" onclick={fresh}>
							<Icon name="refresh" size={16} /> New
						</button>
					</div>
					<p class="mt-1.5 text-sm text-ink-soft">The invite link and QR code already carry it.</p>
				{/if}
			</div>
		{/if}
		{#if onLock}
			<Switch
				checked={locked}
				label="Lock the table"
				hint="Nobody new can sit down. People already here can still come back."
				onchange={onLock}
			/>
		{/if}
	</div>
</section>
