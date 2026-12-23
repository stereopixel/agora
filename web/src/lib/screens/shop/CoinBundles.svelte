<!--
	The coin bundles money buys: a pile of coins that grows with the bundle, what it covers on the
	counter, and the bonus over the smallest. Paid at the merchant of record.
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
	import { ownsItem, type ShopItem } from '#lib/skins/shop.js';

	interface Props {
		bundles: Bundle[];
		/** What's for sale, and what this account has: a bundle says what it covers. */
		items: ShopItem[];
		owned: string[];
		signedIn: boolean;
		busy?: boolean;
		onBuy: (b: Bundle) => void;
	}
	let { bundles, items, owned, signedIn, busy = false, onBuy }: Props = $props();

	const sorted = $derived([...bundles].sort((a, b) => a.coins - b.coins));
	/** Coins per minor unit of the smallest bundle: the rate bonuses are measured against. */
	const base = $derived(sorted[0] ? sorted[0].coins / sorted[0].price : 0);
	const bonus = (b: Bundle) => Math.round((b.coins / b.price / base - 1) * 100);
	const wanted = $derived(
		items.filter((i) => !i.pack && !ownsItem(i, owned)).sort((a, b) => a.coins - b.coins)
	);
	/** What a bundle covers, cheapest first ("Low poly and Steampunk"). */
	function covers(b: Bundle): string {
		let left = b.coins;
		const names: string[] = [];
		for (const i of wanted) {
			if (i.coins > left) break;
			left -= i.coins;
			names.push(i.name);
		}
		if (names.length > 2) return `Covers ${names.length} looks`;
		return names.length ? `Covers ${names.join(' and ')}` : '';
	}
</script>

<ul class="grid grid-cols-2 gap-4 lg:grid-cols-4">
	{#each sorted as b, i (b.productId)}
		<li>
			<svelte:element
				this={signedIn ? 'button' : 'a'}
				href={signedIn ? undefined : '/account?next=/store'}
				class="box-lift relative flex h-full w-full flex-col items-center rounded-xl border-2 border-rule bg-surface px-3 pt-6 pb-4 text-center"
				disabled={signedIn ? busy : undefined}
				onclick={signedIn ? () => onBuy(b) : undefined}
				role={signedIn ? undefined : 'link'}
			>
				{#if bonus(b) > 0}
					<span
						class="stamp absolute -top-3 right-3 rotate-2 rounded border-2 border-rule bg-ochre-soft px-2 py-0.5 text-ink"
					>
						+{bonus(b)}% extra
					</span>
				{/if}
				<span class="relative h-20 w-28" aria-hidden="true">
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
				<span class="mt-3 font-brand text-xl font-extrabold tabular-nums">
					{b.coins.toLocaleString()} coins
				</span>
				<span class="mt-0.5 min-h-10 text-sm text-ink-soft">{covers(b)}</span>
				<span
					class="mt-2 w-full rounded-lg border-2 border-rule bg-ink py-1.5 font-bold text-bg tabular-nums"
				>
					{price(b.price, b.currency)}
				</span>
			</svelte:element>
		</li>
	{/each}
</ul>
