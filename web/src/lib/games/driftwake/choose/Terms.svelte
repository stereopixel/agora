<!--
	Proposing terms for the job under negotiation (D5.1): pick who comes along, then tap a cell to
	give that ally one more of the job's Renown, Scrip, bonus cards or peril dice (a tap past what
	is left wraps to none). The Captain keeps whatever is not given away, so the terms always add
	up. Propose and Cancel are in the prompt bar.
-->
<script lang="ts">
	import SeatMark from '#lib/design/SeatMark.svelte';
	import type { Share } from '#lib/engine/driftwake.js';
	import Glyph from '../Glyph.svelte';
	import { job } from '../data.js';
	import { PARTS, type Part, totals } from '../plan.js';

	interface Props {
		jobId: number;
		captain: number;
		me: number;
		seats: number;
		name: (seat: number) => string;
		/** The terms as they stand; null while they name no ally. */
		onchange: (shares: Share[] | null) => void;
	}
	let { jobId, captain, me, seats, name, onchange }: Props = $props();

	const PART_NAME: Record<Part, string> = {
		renown: 'Renown',
		scrip: 'Scrip',
		bonus: 'Bonus',
		dice: 'Peril dice'
	};
	const GLYPH = { renown: 'renown', scrip: 'scrip', bonus: 'bonus', dice: 'peril' } as const;
	const others = $derived(Array.from({ length: seats }, (_, s) => s).filter((s) => s !== captain));
	const total = $derived(totals(jobId));
	/** Each ally's part; the Captain's is what is left. A proposer who isn't Captain comes along. */
	let allies = $state<Record<number, Record<Part, number>>>({});
	$effect(() => {
		if (me !== captain && !allies[me]) allies[me] = { renown: 0, scrip: 0, bonus: 0, dice: 0 };
	});
	const given = (p: Part) => Object.values(allies).reduce((a, s) => a + s[p], 0);
	const rest = $derived(
		Object.fromEntries(PARTS.map((p) => [p, total[p] - given(p)])) as Record<Part, number>
	);
	function toggle(seat: number) {
		if (seat === me && me !== captain) return;
		if (allies[seat]) delete allies[seat];
		else allies[seat] = { renown: 0, scrip: 0, bonus: 0, dice: 0 };
	}
	function bump(seat: number, p: Part) {
		const s = allies[seat];
		s[p] = rest[p] > 0 ? s[p] + 1 : 0;
	}
	const shares = $derived<Share[]>([
		{ seat: captain, ...rest },
		...Object.entries(allies).map(([seat, s]) => ({ seat: Number(seat), ...s }))
	]);
	$effect(() => onchange(Object.keys(allies).length ? shares : null));
	const parts = $derived(PARTS.filter((p) => total[p] > 0));
</script>

<div class="terms flex w-full flex-col gap-2 rounded-xl p-2">
	<div class="flex items-baseline justify-between gap-2">
		<h3 class="text-sm font-semibold">Terms for {job(jobId).name}</h3>
		<span class="text-xs text-ink-soft">Tap to give one more</span>
	</div>
	<table class="w-full text-sm">
		<thead>
			<tr>
				<th class="text-left text-xs font-medium text-ink-soft">Who</th>
				{#each parts as p (p)}
					<th class="text-xs font-medium text-ink-soft">
						<span class="flex items-center justify-center gap-0.5">
							<Glyph name={GLYPH[p]} size={13} tone /><span class="sr-only sm:not-sr-only">
								{PART_NAME[p]}
							</span>
						</span>
					</th>
				{/each}
			</tr>
		</thead>
		<tbody>
			<tr>
				<th scope="row" class="py-0.5 text-left font-medium">
					<span class="flex items-center gap-1.5">
						<SeatMark seat={captain} size={10} />{captain === me ? 'You' : name(captain)}
						<span class="text-xs font-normal text-ink-soft">keeps the rest</span>
					</span>
				</th>
				{#each parts as p (p)}
					<td class="text-center tabular-nums">{rest[p]}</td>
				{/each}
			</tr>
			{#each others as s (s)}
				<tr>
					<th scope="row" class="py-0.5 text-left font-medium">
						<button
							type="button"
							class="who flex h-11 items-center gap-1.5 rounded-md px-1"
							aria-pressed={!!allies[s]}
							disabled={s === me && me !== captain}
							onclick={() => toggle(s)}
						>
							<span class="box" class:on={!!allies[s]} aria-hidden="true">
								{allies[s] ? '✓' : ''}
							</span>
							<SeatMark seat={s} size={10} />
							<span class="truncate">{s === me ? 'You' : name(s)}</span>
						</button>
					</th>
					{#each parts as p (p)}
						<td class="text-center">
							{#if allies[s]}
								<button
									type="button"
									class="cell h-11 w-full min-w-11 rounded-md tabular-nums"
									aria-label={`${PART_NAME[p]} for ${s === me ? 'you' : name(s)}: ${allies[s][p]}`}
									onclick={() => bump(s, p)}
								>
									{allies[s][p]}
								</button>
							{:else}
								<span class="text-ink-soft">·</span>
							{/if}
						</td>
					{/each}
				</tr>
			{/each}
		</tbody>
	</table>
</div>

<style>
	.terms {
		background: var(--surface);
		border: 1px solid var(--line);
	}
	.who:not(:disabled):hover,
	.cell:hover {
		background: var(--surface-2);
	}
	.cell {
		border: 1px solid var(--line);
		font-weight: 600;
	}
	.box {
		display: inline-grid;
		place-items: center;
		width: 1.1rem;
		height: 1.1rem;
		border-radius: 0.25rem;
		border: 1.5px solid var(--line-strong, var(--line));
		font-size: 0.7rem;
	}
	.box.on {
		background: var(--accent);
		border-color: var(--accent);
		color: var(--accent-ink);
	}
</style>
