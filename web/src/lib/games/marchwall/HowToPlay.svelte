<!--
	Marchwall for players, the Learn page of its rulebook (the spec is
	crates/games/marchwall/RULES.md): each rule short, with a picture; what is easy to miss in a
	callout, worked examples with real tiles.
-->
<script lang="ts">
	import { LAYOUTS } from '#lib/engine/marchwall.js';
	import Rule from '#lib/design/rulebook/Rule.svelte';
	import Callout from '#lib/design/rulebook/Callout.svelte';
	import Example from '#lib/design/rulebook/Example.svelte';
	import TileThumb from './TileThumb.svelte';
	import { layoutOf } from './rulebook.js';
	import { useArt } from '#lib/skins/art.js';
	import { landHref } from './px.js';

	const total = LAYOUTS.reduce((n, t) => n + t.copies, 0);
	const T = (id: string) => layoutOf(id);
	const art = useArt('marchwall');
	const land = $derived(`url('${landHref(art())}')`);
</script>

{#snippet pair(a: string, b: string, follower?: number)}
	<div class="pair">
		<TileThumb layout={T(a)} standing size="7.25em" />
		<TileThumb layout={T(b)} standing size="7.25em" {follower} />
	</div>
{/snippet}

<div class="rules mw-learn" style:--mw-land={land}>
	<Rule title="The goal" lead="Claim roads, towns and priories with your followers.">
		{#snippet art()}{@render pair('town-four-banner', 'priory')}{/snippet}
		<p>
			Together you build one countryside, a tile at a time. When the tiles run out, the most points
			wins.
		</p>
	</Rule>

	<Rule title="Place a tile" lead="Every edge it touches must match.">
		{#snippet art()}{@render pair('road-bend', 'road-straight')}{/snippet}
		<p>
			Draw a tile and set it next to the board: road to road, town to town, meadow to meadow. Turn
			it to fit.
		</p>
		<Callout kind="careful">
			<p>If a tile fits nowhere, it goes back in the box and you draw another.</p>
		</Callout>
	</Rule>

	<Rule title="Send a follower" lead="If you like, one follower onto the tile you just placed.">
		{#snippet art()}{@render pair('town-cap', 'road-straight', 0)}{/snippet}
		<p>
			Onto its road, town, priory or field, but only if no follower is anywhere along that feature
			yet, yours included. You have 7.
		</p>
		<details>
			<summary>When two claims meet</summary>
			<p>
				Two features with followers on them can join later when a tile links them. Then they are one
				feature, and the most followers on it decide who scores.
			</p>
		</details>
	</Rule>

	<Rule title="Score" lead="Whatever your tile finishes scores at once.">
		{#snippet art()}{@render pair('town-corner-banner', 'priory')}{/snippet}
		<ul>
			<li><b>Road:</b> both ends closed. 1 a tile.</li>
			<li><b>Town:</b> walled all round. 2 a tile, +2 a banner.</li>
			<li><b>Priory:</b> the 8 tiles round it placed. 9.</li>
		</ul>
		<p>Its followers come home. The most followers take all; a tie gives all to each.</p>
		<Callout kind="careful">
			<p>
				Roads stop at villages, priories and towns: each arm of a crossroads is its own road. Two
				walls on one tile are two towns unless the town joins them.
			</p>
		</Callout>
		<Example>
			<p>
				A road closed across 3 tiles: <b>3</b>. A town of 2 tiles with a banner: 2 × 2 + 2 =
				<b>6</b>. Your 2 followers against Ada's 1 on that town: you take the 6, Ada nothing.
			</p>
		</Example>
	</Rule>

	<Rule title="The end" lead="When the last tile is placed, unfinished features still pay.">
		{#snippet art()}{@render pair('two-towns-opposite', 'road-bend', 0)}{/snippet}
		<ul>
			<li><b>Road:</b> 1 a tile. <b>Town:</b> 1 a tile, +1 a banner.</li>
			<li><b>Priory:</b> 1, +1 for each tile round it.</li>
			<li><b>Field:</b> 3 for each finished town it touches.</li>
		</ul>
		<details>
			<summary>Fields and herders</summary>
			<p>
				A field is a meadow joined across tiles. A follower on a field is a herder: it stays there
				until the end, and fields only score then. A town counts once for a field, however much of
				it they share.
			</p>
		</details>
	</Rule>

	<section>
		<h3>The {total} tiles</h3>
		<p>Every tile in the box, and how many of each there are.</p>
		<ul class="plain tiles">
			{#each LAYOUTS as t, layout (layout)}
				<li title={t.id.replaceAll('-', ' ')}>
					<TileThumb {layout} /><span>×{t.copies}</span>
				</li>
			{/each}
		</ul>
	</section>
</div>

<style>
	.mw-learn :global(.art .frame) {
		background: var(--mw-land) center / 600% repeat;
	}
	.pair {
		display: flex;
		justify-content: center;
		gap: 0.25em;
		padding: 0.5em 0.25em 0.25em;
	}
	/* two tiles always fit the picture's column, whatever the text size */
	.pair > :global(.standing) {
		width: calc(50% - 0.125em);
		height: auto;
	}
	details {
		margin-top: 0.6em;
		color: var(--ink-soft);
	}
	summary {
		min-height: 2.75rem;
		align-content: center;
		font-weight: 650;
		color: var(--ink);
		cursor: pointer;
	}
	.tiles {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(4.25rem, 1fr));
		gap: 0.5rem;
	}
	.tiles li {
		display: grid;
		justify-items: center;
		font-weight: 700;
	}
</style>
