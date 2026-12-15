<!--
	The coin bundles money buys, each a pile of coins that grows with the bundle and a ribbon for
	the bonus over the smallest. Paid at the merchant of record.
-->
<script lang="ts" module>
	export interface Bundle {
		productId: string;
		coins: number;
		/** Minor units. */
		price: number;
		currency: string;
	}
</script>

<script lang="ts">
	import Coin from '#lib/design/shop/Coin.svelte';
	import { price } from '#lib/skins/catalog.js';

	interface Props {
		bundles: Bundle[];
		signedIn: boolean;
		busy?: boolean;
		onBuy: (b: Bundle) => void;
	}
	let { bundles, signedIn, busy = false, onBuy }: Props = $props();

	const sorted = $derived([...bundles].sort((a, b) => a.coins - b.coins));
	/** Coins per minor unit of the smallest bundle: the rate bonuses are measured against. */
	const base = $derived(sorted[0] ? sorted[0].coins / sorted[0].price : 0);
	const bonus = (b: Bundle) => Math.round((b.coins / b.price / base - 1) * 100);
</script>

<ul class="grid grid-cols-2 gap-3 lg:grid-cols-4">
	{#each sorted as b, i (b.productId)}
		<li>
			<svelte:element
				this={signedIn ? 'button' : 'a'}
				href={signedIn ? undefined : '/account?next=/store'}
				class="bundle relative flex w-full flex-col items-center overflow-hidden rounded-2xl bg-night px-3 pt-5 pb-4 text-on-night ring-1 ring-night-line transition hover:ring-coin"
				disabled={signedIn ? busy : undefined}
				onclick={signedIn ? () => onBuy(b) : undefined}
				role={signedIn ? undefined : 'link'}
			>
				{#if bonus(b) > 0}
					<span
						class="absolute top-2 right-2 rounded-full bg-ribbon px-2 py-0.5 text-xs font-bold text-ribbon-ink"
					>
						+{bonus(b)}%
					</span>
				{/if}
				<span class="pile relative h-20 w-28" aria-hidden="true">
					{#each { length: 2 + i * 2 } as _, c (c)}
						<span
							class="absolute"
							style="left: {50 + ((c % 3) - 1) * (18 + i * 3)}%; bottom: {Math.floor(c / 3) *
								12}px; transform: translateX(-50%)"
						>
							<Coin size={30 + i * 4} />
						</span>
					{/each}
				</span>
				<span class="mt-2 font-brand text-xl font-extrabold tabular-nums">
					{b.coins.toLocaleString()} coins
				</span>
				<span class="mt-2 rounded-full bg-night-accent px-4 py-1 font-bold text-night-accent-ink">
					{price(b.price, b.currency)}
				</span>
			</svelte:element>
		</li>
	{/each}
</ul>
