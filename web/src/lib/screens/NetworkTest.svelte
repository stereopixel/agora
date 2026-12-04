<!--
	The network test: one button, a row per check, a verdict in plain words and a report to
	copy for whoever is helping. Pure view; the page runs `diagnose`.
-->
<script lang="ts">
	import { fade } from 'svelte/transition';
	import Icon from '#lib/design/Icon.svelte';
	import { toast } from '#lib/design/toast.svelte.js';
	import type { NetReport } from '#lib/net/diagnose.js';

	interface Props {
		report: NetReport | null;
		/** What is being tested right now; null when idle. */
		step: string | null;
		onRun: () => void;
	}
	let { report, step, onRun }: Props = $props();

	const badge = {
		good: 'bg-good-soft text-good',
		fair: 'bg-warn-soft text-warn',
		poor: 'bg-danger-soft text-danger',
		offline: 'bg-danger-soft text-danger'
	};

	async function copy() {
		if (!report) return;
		try {
			await navigator.clipboard.writeText(report.text);
			toast('Report copied', 'good');
		} catch {
			toast("Couldn't copy: select the report below instead", 'warn');
		}
	}
</script>

<main class="mx-auto w-full max-w-2xl px-4 pt-6 pb-16 sm:px-8">
	<p class="label">Network test</p>
	<h1 class="mt-2 text-3xl font-semibold sm:text-4xl">Can your browser play peer to peer?</h1>
	<p class="mt-3 leading-relaxed text-ink-soft">
		Agora connects players' browsers straight to each other. This checks what your network allows,
		in about ten seconds. Nothing is sent to other players.
	</p>

	<button class="btn-primary btn-lg mt-6 w-full sm:w-auto" onclick={onRun} disabled={step !== null}>
		{#if step !== null}
			<span
				class="size-4 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none"
			></span>
			Testing…
		{:else}
			<Icon name={report ? 'refresh' : 'signal'} size={18} />
			{report ? 'Test again' : 'Run the test'}
		{/if}
	</button>
	{#if step}
		<p class="mt-3 text-sm text-ink-soft" in:fade>{step}…</p>
	{/if}

	{#if report && step === null}
		<section class="panel mt-8 overflow-hidden" in:fade={{ duration: 200 }}>
			<div class="p-5">
				<span
					class="rounded-full px-2.5 py-1 text-xs font-semibold uppercase {badge[report.verdict]}"
				>
					{report.verdict}
				</span>
				<h2 class="mt-3 text-xl font-semibold">{report.headline}</h2>
				{#each report.advice as a, i (i)}
					<p class="mt-2 text-sm leading-relaxed text-ink-soft">{a}</p>
				{/each}
			</div>
			<ul class="border-t border-line">
				{#each report.checks as c (c.label)}
					<li class="flex items-start gap-3 border-b border-line px-5 py-3.5 last:border-0">
						<span
							class="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full {c.ok === null
								? 'bg-surface-2 text-ink-soft'
								: c.ok
									? 'bg-good-soft text-good'
									: 'bg-danger-soft text-danger'}"
						>
							<Icon name={c.ok === null ? 'more' : c.ok ? 'check' : 'close'} size={14} />
						</span>
						<div class="min-w-0 text-sm sm:flex sm:flex-1 sm:gap-4">
							<p class="font-medium sm:w-44 sm:shrink-0">{c.label}</p>
							<p class="text-ink-soft">{c.detail}</p>
						</div>
					</li>
				{/each}
			</ul>
		</section>
		<details class="mt-4 text-sm">
			<summary class="cursor-pointer py-3 text-ink-soft">Report for whoever is helping you</summary>
			<pre
				class="mt-2 overflow-x-auto rounded-xl border border-line bg-surface-2 p-3 text-xs whitespace-pre-wrap select-all">{report.text}</pre>
			<button class="btn-secondary mt-2" onclick={copy}>
				<Icon name="copy" size={16} /> Copy the report
			</button>
		</details>
	{/if}
</main>
