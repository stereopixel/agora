<!-- Taproom's player aid: what things cost and where the evening is. -->
<script lang="ts">
	import { KIND_NAME, TILE_NAME } from '#lib/engine/taproom.js';
	import { RULES, bonusText } from './data.js';
</script>

<div class="flex flex-col gap-6 text-sm">
	<section>
		<h3 class="font-semibold">Tavern cards</h3>
		<table class="ref-table mt-2">
			<tbody>
				{#each RULES.tavern as t (t.kind)}
					<tr><th scope="row">{KIND_NAME[t.kind]}</th><td>{t.cost} Thalers · {t.vp} points</td></tr>
				{/each}
			</tbody>
		</table>
	</section>
	<section>
		<h3 class="font-semibold">Flip a tile</h3>
		<table class="ref-table mt-2">
			<tbody>
				{#each RULES.tiles as t (t.tile)}
					<tr>
						<th scope="row">{TILE_NAME[t.tile]}</th>
						<td>
							{t.cost} Thalers{#if t.discount}, {t.discount.each} off per {KIND_NAME[
									t.discount.kind
								]} given back{/if}
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
		<p class="mt-2 text-xs text-ink-soft">Every flip brings a Noble (worth 10).</p>
	</section>
	<section>
		<h3 class="font-semibold">Monastery Track</h3>
		<table class="ref-table mt-2">
			<tbody>
				{#each RULES.monastery as b, n (n)}
					{#if b.type !== 'none'}<tr><th scope="row">{n}</th><td>{bonusText(b)}</td></tr>{/if}
				{/each}
			</tbody>
		</table>
	</section>
	<section>
		<h3 class="font-semibold">Nobles</h3>
		<p>{RULES.nobleCosts.map((c, i) => `${i + 1} for ${c} Beer`).join(' · ')}</p>
	</section>
</div>
