<!-- The trade form: offer players cards for cards, or trade a set with the bank. Its draft lives in the table. -->
<script lang="ts">
	import Icon from '#lib/design/Icon.svelte';
	import PartnerPicker from '#lib/design/PartnerPicker.svelte';
	import { GOOD_NAMES, type Counts } from '#lib/engine/emberholm.js';
	import Resource from './Resource.svelte';
	import { stepPick } from './picks.js';
	import { aGood } from './table.logic.js';

	interface Props {
		second: boolean;
		myTurn: boolean;
		busy: boolean;
		/** The seat on turn (offers go to them when it isn't you). */
		current: number;
		name: (seat: number) => string;
		detail: (seat: number) => string;
		partners: number[];
		partner: number | null;
		goods: readonly string[];
		have: Counts;
		give: Counts;
		want: Counts;
		wantMax: number[];
		offerReady: boolean;
		ratios: Counts;
		bank: Counts;
		bankGive: number | null;
		bankTake: number | null;
		bankReady: boolean;
		setSide: (which: 'give' | 'want', next: Counts) => void;
		onsendOffer: () => void;
		onsendBank: () => void;
	}
	let {
		second,
		myTurn,
		busy,
		current,
		name,
		detail,
		partners,
		partner = $bindable(),
		goods,
		have,
		give,
		want,
		wantMax,
		offerReady,
		ratios,
		bank,
		bankGive = $bindable(),
		bankTake = $bindable(),
		bankReady,
		setSide,
		onsendOffer,
		onsendBank
	}: Props = $props();
</script>

{#snippet qty(which: 'give' | 'want', r: number)}
	{@const v = which === 'give' ? give : want}
	{@const max = which === 'give' ? have : wantMax}
	{@const what = GOOD_NAMES[r].toLowerCase()}
	<span class="qty {which}" class:set={v[r] > 0}>
		<button
			aria-label="{which === 'give' ? 'Give' : 'Want'} one {what} less"
			disabled={busy || v[r] === 0}
			onclick={() => setSide(which, stepPick(v, r, -1, max) as Counts)}
		>
			<Icon name="minus" size={14} />
		</button>
		<span class="n" aria-live="polite">{v[r]}</span>
		<button
			aria-label="{which === 'give' ? 'Give' : 'Want'} one {what} more"
			disabled={busy || v[r] >= max[r]}
			onclick={() => setSide(which, stepPick(v, r, 1, max) as Counts)}
		>
			<Icon name="plus" size={14} />
		</button>
	</span>
{/snippet}

<div class="space-y-4">
	{#if second}
		<p class="text-sm text-ink-soft">
			A second turn: no trading with other players, only with the bank.
		</p>
	{:else}
		<section>
			<h4 class="text-sm font-semibold">
				{myTurn ? 'Offer a trade' : `Offer ${name(current)} a trade`}
			</h4>
			{#if myTurn}
				<div class="mt-2">
					<PartnerPicker seats={partners} bind:value={partner} {name} {detail} />
				</div>
			{/if}
			<!-- one row per good: what you hold, then how many you give and want -->
			<table class="trade-table mt-3">
				<thead>
					<tr>
						<th><span class="sr-only">Resource</span></th>
						<th>You give</th>
						<th>You want</th>
					</tr>
				</thead>
				<tbody>
					{#each goods as _, r (r)}
						<tr>
							<th scope="row">
								<Resource resource={r} size="sm" count={have[r]} faint={have[r] === 0} />
								<span class="sr-only">{GOOD_NAMES[r]}, you hold {have[r]}</span>
							</th>
							<td>{@render qty('give', r)}</td>
							<td>{@render qty('want', r)}</td>
						</tr>
					{/each}
				</tbody>
			</table>
			<button
				class="btn-accent mt-3 h-11 w-full"
				disabled={!offerReady || busy}
				onclick={onsendOffer}
			>
				<Icon name="send" size={16} /> Send offer {partner !== null
					? `to ${name(partner)}`
					: 'to anyone'}
			</button>
			<p class="mt-1.5 text-xs text-ink-soft">The cards you give are shown when you offer them.</p>
		</section>
	{/if}
	{#if myTurn}
		<section class="border-t border-line pt-4">
			<h4 class="text-sm font-semibold">Trade with the bank</h4>
			<p class="mt-0.5 text-xs text-ink-soft">
				{goods.some((_, r) => have[r] >= ratios[r])
					? 'Give a set of one resource for any one other.'
					: `You need ${Math.min(...goods.map((_, r) => ratios[r]))} of one resource${goods.some((_, r) => ratios[r] < 4) ? '' : ' (fewer at a harbour)'}.`}
			</p>
			<!-- one row per good, like the offer above: a set to give, or one to take -->
			<table class="trade-table mt-2">
				<thead>
					<tr>
						<th><span class="sr-only">Resource</span></th>
						<th>You give</th>
						<th>You get</th>
					</tr>
				</thead>
				<tbody>
					{#each goods as _, r (r)}
						{@const left = bank[r]}
						<tr>
							<th scope="row">
								<Resource resource={r} size="sm" count={have[r]} faint={have[r] === 0} />
								<span class="sr-only">{GOOD_NAMES[r]}, you hold {have[r]}</span>
							</th>
							<td>
								<button
									class="bank-pick give"
									data-tut="bank-give:{r}"
									aria-pressed={bankGive === r}
									disabled={have[r] < ratios[r] || busy}
									aria-label="Give {ratios[r]} {GOOD_NAMES[r].toLowerCase()}"
									onclick={() => {
										bankGive = bankGive === r ? null : r;
										if (bankTake === r) bankTake = null;
									}}
								>
									{ratios[r]}
									{#if ratios[r] < 4}<span class="rate">harbour</span>{/if}
								</button>
							</td>
							<td>
								<button
									class="bank-pick get"
									data-tut="bank-take:{r}"
									aria-pressed={bankTake === r}
									disabled={r === bankGive || left === 0 || busy}
									aria-label="Get {aGood(r)}, {left} in the bank"
									onclick={() => (bankTake = bankTake === r ? null : r)}
								>
									{left ? 1 : 'none left'}
								</button>
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
			<button
				class="btn-secondary mt-3 h-11 w-full"
				data-tut="bank-confirm"
				disabled={!bankReady || busy}
				onclick={onsendBank}
			>
				{bankGive !== null && bankTake !== null
					? `Give ${ratios[bankGive]} ${GOOD_NAMES[bankGive].toLowerCase()} for ${aGood(bankTake)}`
					: 'Trade with the bank'}
			</button>
		</section>
	{/if}
</div>

<style>
	.bank-pick {
		display: inline-flex;
		min-width: 6.5rem;
		height: 2.75rem;
		align-items: center;
		justify-content: center;
		gap: 0.35rem;
		border-radius: 999px;
		background: var(--surface-2);
		padding-inline: 0.75rem;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}
	.bank-pick:hover:not(:disabled) {
		background: var(--line);
	}
	.bank-pick:disabled {
		cursor: default;
		color: var(--ink-faint);
		font-weight: 500;
	}
	.bank-pick .rate {
		font-size: 0.7rem;
		font-weight: 500;
		color: var(--ink-soft);
	}
	.bank-pick.give[aria-pressed='true'] {
		background: var(--danger-soft);
		color: var(--danger);
		box-shadow: inset 0 0 0 1.5px currentColor;
	}
	.bank-pick.get[aria-pressed='true'] {
		background: var(--accent-soft);
		color: var(--accent);
		box-shadow: inset 0 0 0 1.5px currentColor;
	}
	.trade-table {
		width: 100%;
		border-collapse: collapse;
	}
	.trade-table thead th {
		padding-bottom: 0.25rem;
		color: var(--ink-soft);
		font-size: 0.75rem;
		font-weight: 500;
		text-align: center;
	}
	.trade-table tbody th {
		width: 3rem;
		padding: 0.15rem 0;
	}
	.trade-table td {
		text-align: center;
	}
	.qty {
		display: inline-flex;
		align-items: center;
		border-radius: 999px;
		background: var(--surface-2);
	}
	.qty button {
		display: grid;
		width: 2.75rem;
		height: 2.75rem;
		place-items: center;
		border-radius: 999px;
		color: var(--ink);
	}
	.qty button:hover:not(:disabled) {
		background: var(--line);
	}
	.qty button:disabled {
		cursor: default;
		color: var(--ink-faint);
		opacity: 0.5;
	}
	.qty .n {
		min-width: 1.25rem;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
		text-align: center;
	}
	.qty.give.set {
		background: var(--danger-soft);
		color: var(--danger);
	}
	.qty.want.set {
		background: var(--accent-soft);
		color: var(--accent);
	}
</style>
