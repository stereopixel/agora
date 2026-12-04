<!--
	A job on the Board: its kind and name, what it needs (one chip per requirement), its peril
	dice and its rewards. `left` (a running job) shows what is still needed instead; met
	requirements fade. One height everywhere so the Board never shifts.
-->
<script lang="ts">
	import { tooltip } from '#lib/design/tooltip.js';
	import Glyph from './Glyph.svelte';
	import { JOB_KIND_NAME, REQS, REQ_NAME, job } from './data.js';
	import { jobHelp } from './explain.js';

	interface Props {
		id: number;
		/** Still needed, per requirement, while it runs. */
		left?: number[] | null;
		selected?: boolean;
		/** Tappable now. */
		active?: boolean;
		/** Under negotiation or running. */
		marked?: boolean;
		onclick?: () => void;
		/** The click only opens it to read: not a choice, so not pressed or unpressed. */
		reads?: boolean;
	}
	let {
		id,
		left = null,
		selected = false,
		active = false,
		marked = false,
		onclick,
		reads = false
	}: Props = $props();
	const j = $derived(job(id));
	const need = $derived(
		REQS.map((r, i) => ({ r, n: left ? left[i] : j.need[i], printed: j.need[i] })).filter(
			(x) => x.printed > 0
		)
	);
	const label = $derived(
		`${j.name}, ${JOB_KIND_NAME[j.kind]}: needs ${need.map((x) => `${x.n} ${REQ_NAME[x.r]}`).join(', ')}; ${j.dice} peril ${j.dice === 1 ? 'die' : 'dice'}; pays ${j.renown} Renown, ${j.scrip} Scrip${j.bonus ? `, ${j.bonus} bonus card` : ''}`
	);
</script>

<svelte:element
	this={onclick ? 'button' : 'div'}
	type={onclick ? 'button' : undefined}
	class="job flex h-full min-h-0 w-full overflow-hidden flex-col gap-1 rounded-lg p-2 text-left"
	class:selected
	class:active
	class:marked
	aria-label={label}
	aria-pressed={onclick && !reads ? selected : undefined}
	{@attach tooltip(jobHelp(id))}
	{onclick}
	role={onclick ? undefined : 'group'}
>
	<span class="kind text-[0.65rem] font-semibold tracking-wide uppercase">
		{JOB_KIND_NAME[j.kind]}
	</span>
	<span class="name shrink-0 truncate text-sm leading-tight font-semibold">{j.name}</span>
	<span class="flex flex-wrap gap-1">
		{#each need as x (x.r)}
			<span class="chip" class:met={left && x.n === 0} style:--tone="var(--dw-{x.r})">
				<Glyph name={x.r} size={13} />
				<span class="tabular-nums">{left && x.n === 0 ? '✓' : x.n}</span>
			</span>
		{/each}
	</span>
	<span class="mt-auto flex flex-wrap items-center justify-between gap-x-1 text-xs">
		<span class="flex items-center gap-0.5">
			{#each Array(j.dice) as _, i (i)}<Glyph name="peril" size={13} tone />{/each}
			{#if !j.dice}<span class="soft">no dice</span>{/if}
		</span>
		<span class="flex items-center gap-1.5 tabular-nums">
			{#if j.renown}<span class="flex items-center gap-0.5">
					<Glyph name="renown" size={13} tone />{j.renown}
				</span>{/if}
			<span class="flex items-center gap-0.5"><Glyph name="scrip" size={13} />{j.scrip}</span>
			{#if j.bonus}<span class="flex items-center gap-0.5">
					<Glyph name="bonus" size={13} />{j.bonus}
				</span>{/if}
		</span>
	</span>
</svelte:element>

<style>
	.job {
		background: var(--dw-card);
		color: var(--dw-card-ink);
		box-shadow: var(--shadow-card, 0 1px 2px rgb(0 0 0 / 0.3));
		outline: 2px solid transparent;
		outline-offset: 2px;
	}
	.job.active {
		cursor: pointer;
	}
	.job.active:hover {
		outline-color: color-mix(in srgb, var(--accent) 50%, transparent);
	}
	.job.selected,
	.job.marked {
		outline-color: var(--accent);
	}
	.kind,
	.soft {
		color: color-mix(in srgb, var(--dw-card-ink) 65%, transparent);
	}
	.chip {
		display: inline-flex;
		align-items: center;
		gap: 0.15rem;
		padding: 0 0.35rem;
		border-radius: 999px;
		font-size: 0.75rem;
		font-weight: 700;
		color: var(--dw-card-ink);
		background: color-mix(in srgb, var(--tone) 22%, var(--dw-card));
		border: 1px solid var(--tone);
	}
	.chip :global(svg) {
		color: var(--tone);
	}
	/* Met: drawn hollow, the text kept at full contrast. */
	.chip.met {
		background: var(--dw-card);
		border-style: dashed;
	}
</style>
