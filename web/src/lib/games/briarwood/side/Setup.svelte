<!--
	What you choose before the woods are yours, in your side: a faction, the Vagabond's character, a
	lord, or the building to place. Each says what it does; Confirm is in the bar.
-->
<script lang="ts">
	import type { Works } from '#lib/engine/briarwood.js';
	import { tooltip } from '#lib/design/tooltip.js';
	import {
		CHARACTER,
		COLUMN_NAME,
		FACTION_BLURB,
		FACTION_SHORT,
		ITEM_NAME,
		LORD_NAME,
		LORD_TEXT,
		WORKS_NAME
	} from '../data.js';
	import ItemGlyph from '../ItemGlyph.svelte';
	import { ofType } from '../plan.js';
	import { ART, portraitOf } from '../px.js';
	import { bwPic } from '../symbols.js';
	import type { Planner } from '../turn/planner.svelte.js';

	const WORKS_TEXT: Record<Works, string> = {
		mill: 'Makes a timber every Dawn',
		workshop: 'Crafts cards',
		lodge: 'Recruits warriors'
	};
	let { p }: { p: Planner } = $props();
	const draft = $derived(p.draft);
	const lords = $derived(ofType(p.legal, 'lord'));
	const left = $derived.by(() => {
		const n = new Map<Works, number>();
		for (const w of p.pub?.marquise?.toPlace ?? []) n.set(w, (n.get(w) ?? 0) + 1);
		return [...n.keys()];
	});
</script>

{#snippet row(o: {
	id: string;
	pic?: string;
	name: string;
	text: string;
	on: boolean;
	pick: () => void;
	items?: readonly string[];
})}
	<li>
		<button class="row" aria-pressed={o.on} data-tut={o.id} disabled={p.busy} onclick={o.pick}>
			{#if o.pic}<img src={o.pic} alt="" draggable="false" />{/if}
			<span class="words">
				<b>{o.name}</b>
				<span class="text">{o.text}</span>
				{#if o.items}
					<span class="items">
						{#each o.items as it, i (i)}
							<span {@attach tooltip(ITEM_NAME[it as 'boots'])}>
								<ItemGlyph item={it as 'boots'} size={20} />
								<span class="sr-only">{ITEM_NAME[it as 'boots']}</span>
							</span>
						{/each}
					</span>
				{/if}
			</span>
		</button>
	</li>
{/snippet}

<ul class="list">
	{#if p.setup?.type === 'pick'}
		{#each ofType(p.legal, 'pick') as a (a.faction)}
			{@render row({
				id: `pick:${a.faction}`,
				pic: ART.href(portraitOf(a.faction)),
				name: FACTION_SHORT[a.faction],
				text: FACTION_BLURB[a.faction],
				on: draft?.type === 'pick' && draft.faction === a.faction,
				pick: () => (p.draft = a)
			})}
		{/each}
	{:else if p.choosing}
		{#each ofType(p.legal, 'character') as a (a.character)}
			{@const c = CHARACTER[a.character]}
			{@render row({
				id: `char:${a.character}`,
				name: c.name,
				text: `${c.special}: ${c.text}`,
				items: c.items,
				on: draft?.type === 'character' && draft.character === a.character,
				pick: () => (p.draft = a)
			})}
		{/each}
	{:else if lords.length}
		{#each lords as a (a.lord)}
			{@render row({
				id: `lord:${a.lord}`,
				name: LORD_NAME[a.lord],
				text: `${LORD_TEXT[a.lord].text} Stewards: ${LORD_TEXT[a.lord].stewards.map((c) => COLUMN_NAME[c]).join(' and ')}.`,
				on: draft?.type === 'lord' && draft.lord === a.lord,
				pick: () => (p.draft = a)
			})}
		{/each}
	{:else}
		{#each left as w (w)}
			{@render row({
				id: `works:${w}`,
				pic: bwPic(w, p.me),
				name: WORKS_NAME[w],
				text: WORKS_TEXT[w],
				on: p.mode === `works-${w}`,
				pick: () => ((p.draft = null), (p.mode = `works-${w}`))
			})}
		{/each}
	{/if}
</ul>

<style>
	.list {
		display: grid;
		gap: 0.4rem;
	}
	.row {
		display: flex;
		width: 100%;
		min-height: 3.4rem;
		align-items: center;
		gap: 0.6rem;
		border: 2px solid var(--line-strong);
		border-radius: 0.55rem;
		background: var(--surface);
		padding: 0.4rem 0.55rem;
		text-align: left;
	}
	.row:hover {
		border-color: var(--accent);
	}
	.row:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.row[aria-pressed='true'] {
		border-color: var(--accent);
		background: color-mix(in srgb, var(--accent) 14%, var(--surface));
		box-shadow: 3px 3px 0 var(--shadow-ink);
	}
	.row img {
		width: 2.6rem;
		height: 2.6rem;
		flex: none;
		object-fit: contain;
	}
	.words {
		display: grid;
		gap: 0.1rem;
		line-height: 1.25;
	}
	.text {
		font-size: 0.78rem;
		color: var(--ink-soft);
	}
	.items {
		display: flex;
		gap: 0.3rem;
	}
</style>
