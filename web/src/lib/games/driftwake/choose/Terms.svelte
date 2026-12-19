<!--
	Proposing terms for the contract under negotiation (D5.1): pick who comes along, then tap a cell to
	give that ally one more of the contract's Prestige, Credits, bonus cards or hazard dice (a tap past what
	is left wraps to none). The Mission Leader keeps whatever is not given away, so the terms always add
	up. Propose and Cancel are in the prompt bar.
-->
<script lang="ts">
	import { untrack } from 'svelte';
	import SeatMark from '#lib/design/SeatMark.svelte';
	import type { Share } from '#lib/engine/driftwake.js';
	import Glyph from '../Glyph.svelte';
	import { REQS, REQ_NAME, contract } from '../data.js';
	import { PARTS, type Part, totals } from '../plan.js';

	interface Props {
		contractId: number;
		missionLeader: number;
		me: number;
		seats: number;
		name: (seat: number) => string;
		/** The terms as they stand; null while they name no ally. */
		onchange: (shares: Share[] | null) => void;
	}
	let { contractId, missionLeader, me, seats, name, onchange }: Props = $props();

	const PART_NAME: Record<Part, string> = {
		prestige: 'Prestige',
		credits: 'Credits',
		bonus: 'Bonus',
		dice: 'Hazard dice'
	};
	const GLYPH = {
		prestige: 'prestige',
		credits: 'credits',
		bonus: 'bonus',
		dice: 'hazard'
	} as const;
	const others = $derived(
		Array.from({ length: seats }, (_, s) => s).filter((s) => s !== missionLeader)
	);
	const total = $derived(totals(contractId));
	const def = $derived(contract(contractId));
	const needs = $derived(
		REQS.flatMap((r, i) => (def.need[i] ? [{ req: r, n: def.need[i], name: REQ_NAME[r] }] : []))
	);
	/** Each ally's part; the Mission Leader's is what is left. A proposer who isn't Mission Leader comes along. */
	let allies = $state<Record<number, Record<Part, number>>>({});
	$effect(() => {
		if (me !== missionLeader) {
			untrack(() => {
				if (!allies[me]) allies[me] = { prestige: 0, credits: 0, bonus: 0, dice: 0 };
			});
		} else if (others.length === 1) {
			const only = others[0];
			untrack(() => {
				if (!allies[only]) allies[only] = { prestige: 0, credits: 0, bonus: 0, dice: 0 };
			});
		}
	});
	const hasAlly = $derived(Object.keys(allies).length > 0);
	const given = (p: Part) => Object.values(allies).reduce((a, s) => a + s[p], 0);
	const rest = $derived(
		Object.fromEntries(PARTS.map((p) => [p, total[p] - given(p)])) as Record<Part, number>
	);
	function toggle(seat: number) {
		if (seat === me && me !== missionLeader) return;
		if (allies[seat]) delete allies[seat];
		else allies[seat] = { prestige: 0, credits: 0, bonus: 0, dice: 0 };
	}
	function bump(seat: number, p: Part) {
		const s = allies[seat];
		s[p] = rest[p] > 0 ? s[p] + 1 : 0;
	}
	const shares = $derived<Share[]>([
		{ seat: missionLeader, ...rest },
		...Object.entries(allies).map(([seat, s]) => ({ seat: Number(seat), ...s }))
	]);
	$effect(() => onchange(Object.keys(allies).length ? shares : null));
	const parts = $derived(PARTS.filter((p) => total[p] > 0));
</script>

<div class="terms flex w-full flex-col gap-2 rounded-xl p-2" data-tut="terms">
	<div class="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
		<div class="flex flex-wrap items-center gap-x-2 gap-y-0.5">
			<h3 class="text-sm font-semibold">Terms for {def.name}</h3>
			{#if needs.length}
				<span class="flex items-center gap-1.5 text-xs text-ink-soft" aria-label="Requirements">
					{#each needs as item (item.req)}
						<span class="inline-flex items-center gap-0.5 tabular-nums" title={item.name}>
							<Glyph name={item.req} size={12} tone />{item.n}
						</span>
					{/each}
				</span>
			{/if}
		</div>
		<span class="text-xs text-ink-soft">
			{hasAlly ? 'Tap a number to add (wraps to 0)' : 'Pick at least one ally'}
		</span>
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
							</span><span class="tabular-nums opacity-75">({total[p]})</span>
						</span>
					</th>
				{/each}
			</tr>
		</thead>
		<tbody>
			<tr>
				<th scope="row" class="py-0.5 text-left font-medium">
					<span class="flex items-center gap-1.5">
						<SeatMark seat={missionLeader} size={10} />{missionLeader === me
							? 'You'
							: name(missionLeader)}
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
							data-tut="terms-ally-{s}"
							aria-pressed={!!allies[s]}
							disabled={s === me && me !== missionLeader}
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
									data-tut="terms-cell-{s}-{p}"
									class:has={allies[s][p] > 0}
									disabled={rest[p] === 0 && allies[s][p] === 0}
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
	.cell:not(:disabled):hover {
		background: var(--surface-2);
	}
	.cell {
		border: 1px solid var(--line);
		font-weight: 600;
	}
	.cell.has {
		border-color: var(--accent);
		background: color-mix(in srgb, var(--accent) 12%, var(--surface));
	}
	.cell:disabled {
		opacity: 0.4;
		cursor: default;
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
