<!--
	Everything of yours in Dustreach, big enough to read: the four goods, your cubes in HQ and in
	each action box (with what using a box again costs), the Barracks and your Personality cards.
	Drawn in the left column of the side mat; rows keep one height all game (they never come and
	go, only their numbers change), and the pictures are `Glyph.svelte`'s, the same as on the board.
-->
<script lang="ts">
	import type { Player } from '#lib/engine/dustreach.js';
	import Tip from '#lib/design/Tip.svelte';
	import { GOOD_GLYPH, RULES } from './data.js';
	import Glyph from './Glyph.svelte';

	interface Props {
		me: Player;
		/** The score's farm and phosphate parts are on the header; this is what you hold. */
		farms: number;
		/** `goods`: the four stores (above your actions); `rest`: boxes, barracks and cards (below). */
		part: 'goods' | 'rest';
	}
	let { me, farms, part }: Props = $props();
	const hq = $derived(RULES.cubes - me.boxes.reduce((a, b) => a + b, 0));
	const KIND = {
		persistent: 'Always',
		combat: 'In a fight',
		oneUse: 'Once',
		score: 'Scores'
	} as const;
</script>

<div class="holdings">
	{#if part === 'goods'}
		<section aria-label="Goods">
			<div class="goods">
				{#each RULES.goods as g, i (g)}
					<Tip
						class="block! w-full"
						text={i === 3
							? 'Phosphate: 3 points each at the end.'
							: i === 2
								? 'Gold pays for units, repeats and recruits.'
								: `${g} builds railways (1 coal and 1 iron a track pair).`}
					>
						<span class="good" class:empty={me.stock[i] === 0}>
							<span class="pic"><Glyph name={GOOD_GLYPH[i]} /></span>
							<span class="n">{me.stock[i]}</span>
							<span class="t">{g}</span>
						</span>
					</Tip>
				{/each}
			</div>
		</section>
	{:else}
		<section aria-label="Action boxes">
			<h4>
				<span>Action boxes</span>
				<span class="sub"><Glyph name="cube" size={12} color="var(--ink-soft)" /> {hq} in HQ</span>
			</h4>
			<div class="boxes">
				{#each RULES.boxes as b, i (b)}
					{@const k = me.boxes[i] ?? 0}
					<span class="box" class:used={k > 0}>
						<span class="bn">{b}</span>
						<span class="pips" aria-label="{k} cubes">
							{#each Array.from({ length: Math.min(k, 5) }) as _, p (p)}<span class="pip"
								></span>{/each}
							{#if k > 5}<span class="more">+{k - 5}</span>{/if}
						</span>
						<span class="fee">{k > 0 ? `next +${k} gold` : 'free'}</span>
					</span>
				{/each}
			</div>
		</section>

		<section aria-label="Barracks">
			<h4>
				<span>Barracks</span>
				<span class="sub">{me.units.reduce((a, b) => a + b, 0)} units · {farms} farms</span>
			</h4>
			<div class="units">
				{#each RULES.units as u, i (u.name)}
					<span class="unit" class:none={!me.units[i]}>
						<span class="un">{u.name}</span>
						<span class="up">
							{#each Array.from({ length: Math.min(me.units[i] ?? 0, 6) }) as _, p (p)}<span
									class="uc"
								></span>{/each}
							{#if (me.units[i] ?? 0) === 0}<span class="none-t">none</span>{/if}
						</span>
						<span class="us">
							hits {u.capacity} · {u.range === 0 ? 'rail' : `reach ${u.range}`}
						</span>
					</span>
				{/each}
			</div>
		</section>

		<section aria-label="Help cards">
			<h4>
				<span>Help cards</span>
				<span class="sub">{me.cards.length}</span>
			</h4>
			<div class="cards">
				{#each me.cards as c (c)}
					{@const p = RULES.personalities[c]}
					<span class="card {p.kind}">
						<span class="ck">{KIND[p.kind]}</span>
						<span class="cn">{p.name}</span>
						<span class="ct">{p.text}</span>
					</span>
				{:else}
					<span class="nocard">No help cards yet. Recruit takes one from the line.</span>
				{/each}
			</div>
		</section>
	{/if}
</div>

<style>
	.holdings {
		display: flex;
		flex-direction: column;
		gap: 0.9rem;
		color: var(--ink);
	}
	h4 {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		margin-bottom: 0.35rem;
		font-size: 0.75rem;
		font-weight: 700;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: var(--ink-soft);
	}
	.sub {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		font-weight: 600;
		letter-spacing: 0;
		text-transform: none;
	}
	.goods {
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 0.4rem;
	}
	.good {
		width: 100%;
		display: grid;
		justify-items: center;
		gap: 0.1rem;
		height: 4.4rem;
		align-content: center;
	}
	.good.empty .n {
		color: var(--ink-soft);
	}
	.good.empty .pic {
		opacity: 0.45;
	}
	.pic {
		display: block;
		width: 1.9rem;
		height: 1.9rem;
	}
	.n {
		font-size: 1.35rem;
		font-weight: 800;
		line-height: 1;
		font-variant-numeric: tabular-nums;
	}
	.t {
		font-size: 0.65rem;
		color: var(--ink-soft);
	}
	.boxes {
		display: grid;
		grid-template-columns: repeat(2, 1fr);
		gap: 0.35rem;
	}
	.box {
		display: grid;
		grid-template-columns: 1fr auto;
		grid-template-rows: auto auto;
		gap: 0.1rem 0.4rem;
		height: 3.1rem;
		align-content: center;
		padding: 0 0.55rem;
		border-radius: 0.7rem;
		border: 1px solid var(--line);
		background: var(--surface-2);
	}
	.box.used {
		background: var(--surface);
		border-color: color-mix(in srgb, var(--accent) 45%, var(--line));
	}
	.bn {
		font-size: 0.78rem;
		font-weight: 650;
	}
	.pips {
		display: flex;
		align-items: center;
		gap: 2px;
	}
	.pip {
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 2px;
		background: var(--accent);
	}
	.more {
		font-size: 0.65rem;
		font-weight: 700;
	}
	.fee {
		grid-column: 1 / -1;
		font-size: 0.65rem;
		color: var(--ink-soft);
	}
	.units {
		display: flex;
		flex-direction: column;
		gap: 0.3rem;
	}
	.unit {
		display: grid;
		grid-template-columns: 6.4rem 1fr auto;
		align-items: center;
		gap: 0.4rem;
		height: 2.3rem;
		padding: 0 0.6rem;
		border-radius: 0.7rem;
		border: 1px solid var(--line);
		background: var(--surface);
	}
	.unit.none {
		background: var(--surface-2);
	}
	.un {
		font-size: 0.78rem;
		font-weight: 650;
	}
	.up {
		display: flex;
		gap: 3px;
	}
	.uc {
		width: 0.7rem;
		height: 1rem;
		border-radius: 3px 3px 5px 5px;
		background: var(--ink);
	}
	.none-t {
		font-size: 0.65rem;
		color: var(--ink-soft);
	}
	.us {
		font-size: 0.65rem;
		color: var(--ink-soft);
		white-space: nowrap;
	}
	.cards {
		display: flex;
		flex-direction: column;
		gap: 0.4rem;
	}
	.card {
		display: grid;
		gap: 0.15rem;
		padding: 0.55rem 0.7rem;
		border-radius: 0.8rem;
		border: 1px solid var(--line);
		border-left: 4px solid var(--dr-farm);
		background: var(--surface);
		box-shadow: var(--shadow-card);
	}
	.card.combat {
		border-left-color: var(--dr-sleeper);
	}
	.card.oneUse {
		border-left-color: var(--dr-gold);
	}
	.card.score {
		border-left-color: var(--dr-iron);
	}
	.ck {
		font-size: 0.6rem;
		font-weight: 700;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		color: var(--ink-soft);
	}
	.cn {
		font-size: 0.85rem;
		font-weight: 700;
	}
	.ct {
		font-size: 0.72rem;
		color: var(--ink-soft);
		line-height: 1.3;
	}
	.nocard {
		padding: 0.6rem 0.7rem;
		border-radius: 0.8rem;
		border: 1px dashed var(--line);
		font-size: 0.75rem;
		color: var(--ink-soft);
	}
</style>
