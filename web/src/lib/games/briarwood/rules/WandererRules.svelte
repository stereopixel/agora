<!-- The Vagabond, for players (RULES.md R9). Part of `HowToPlay`. -->
<script lang="ts">
	import Rule from '#lib/design/rulebook/Rule.svelte';
	import Portrait from './Portrait.svelte';
	import ItemGlyph from '../ItemGlyph.svelte';
	import { CHARACTER, CHARACTERS, ITEM_NAME, RULES, TRACK } from '../data.js';
	import type { Item } from '#lib/engine/briarwood.js';

	const USES: [Item, string][] = [
		['boots', 'Move one step.'],
		['sword', 'Battle. Your undamaged swords also cap the hits you roll.'],
		['torch', 'Explore a ruin, or your character’s own action.'],
		['crossbow', 'Strike: remove an enemy warrior, or another piece if they have none there.'],
		['hammer', 'Repair a damaged item, or craft (one hammer per cost symbol).'],
		['kettle', `On its track (up to ${TRACK}): turn up two more items each Dawn.`],
		['coins', `On their track (up to ${TRACK}): draw one more card at Dusk.`],
		['bag', `On its track (up to ${TRACK}): keep two more items.`]
	];
</script>

<Rule title="The Vagabond">
	{#snippet art()}<Portrait faction="vagabond" />{/snippet}
	<p>
		A single pawn and a pack of <b>items</b>. Using an item turns it face down (<b>used</b>); each
		Dawn some turn face up again. A hit <b>damages</b> an item instead of removing your pawn; repair it,
		or end a turn in a forest. Any ready item can pay for Aid or a quest that names it.
	</p>
	<ul>
		{#each USES as [item, use] (item)}
			<li><ItemGlyph {item} size={16} /> <b>{ITEM_NAME[item]}:</b> {use}</li>
		{/each}
	</ul>
	<p><b>Ways to score</b>, since you have no buildings:</p>
	<ul>
		<li><b>Explore</b> a ruin in your glade: take its item and score 1.</li>
		<li>
			<b>Quests</b> (three face up): in a glade of the quest’s suit, use its two items. Then score 1 for
			each quest of that suit you have done, this one included, or draw two cards.
		</li>
		<li>
			<b>Aid</b>: use any item and give a card matching your glade to a faction with pieces there.
			Aid one faction enough times in a turn (1, then 2, then 3) to warm it a step, which scores;
			each Aid to an ally scores 2. You may take one of their crafted items.
		</li>
		<li><b>Craft</b> item cards: score the points on them and keep the item.</li>
		<li>
			<b>Fight the Hostile</b>: removing a faction’s warrior turns it Hostile (no points for that
			one). After that, each of its pieces you remove in battle on your turn scores. Moving into its
			warriors then costs a second boots.
		</li>
	</ul>
	<p>
		<b>Allies</b> can walk with you and fight beside you; losing more of their warriors than you
		damage items in a battle turns them Hostile. At the start of your turn you may <b>slink</b> one step
		for free, even into a forest. With no undamaged sword you are defenceless.
	</p>
	<p><b>Characters</b>, each with its own starting items and torch action:</p>
	<ul>
		{#each CHARACTERS as c (c)}
			<li><b>{CHARACTER[c].name}:</b> {CHARACTER[c].special}: {CHARACTER[c].text}</li>
		{/each}
	</ul>
	<p>
		With four players, instead of a dominance goal of its own it may play a dominance card (with {RULES.dominancePoints}
		points) to join the player with the fewest points in a <b>coalition</b> and share their win.
	</p>
</Rule>
