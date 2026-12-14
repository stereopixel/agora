<!-- Marchwall for players, in plain words (the spec is crates/games/marchwall/RULES.md). -->
<script lang="ts">
	import { LAYOUTS } from '#lib/engine/marchwall.js';
	import TileThumb from './TileThumb.svelte';

	const total = LAYOUTS.reduce((n, t) => n + t.copies, 0);
</script>

<div class="rules">
	<section>
		<h3>The goal</h3>
		<p>
			Build roads, towns and priories across the shared board and send your followers to claim them.
			When the tiles run out, the player with the most points wins.
		</p>
	</section>

	<section>
		<h3>Your turn</h3>
		<ol>
			<li>
				<b>Draw</b> a tile and <b>place</b> it next to the board. Every edge it touches must match: a
				road to a road, a town to a town, a meadow to a meadow. Turn it to fit.
			</li>
			<li>
				Optionally <b>send out one follower</b> on a road, a town, the priory or a field of the tile
				you just placed. A feature may hold only one follower, so none can join one that's already
				taken. With Farmers on, a follower on a field is a <b>herder</b>; it stays there until the
				end.
			</li>
			<li>
				<b>Score</b> every road, town or priory that this tile closed.
			</li>
		</ol>
		<p>
			Roads end where they reach a village, a priory or a town, so each arm of a crossroads is its
			own road. Two walls on one tile are two towns unless the town joins them.
		</p>
		<p class="example">If a tile fits nowhere, it goes back into the box and you draw another.</p>
	</section>

	<section>
		<h3>Scoring</h3>
		<ul>
			<li><b>Road:</b> 1 point per tile, when both ends close.</li>
			<li><b>Town:</b> 2 points per tile and 2 per banner, when it is walled in all round.</li>
			<li><b>Priory:</b> 9 points once the eight tiles around it are placed.</li>
			<li>
				<b>Field</b> (Farmers): 3 points at the end for each completed town next to it. The herder with
				the most takes them.
			</li>
		</ul>
		<p>
			The player with the most followers on a scored feature takes its points; a tie gives everyone
			tied the full amount. Scored followers come home.
		</p>
	</section>

	<section>
		<h3>The end</h3>
		<p>
			The game ends when a player must draw and the box is empty. Each unfinished road scores 1 per
			tile, each unfinished town 1 per tile and 1 per banner, and each unfinished priory 1 plus the
			tiles around it. Each field scores 3 for every completed town beside it. The most points wins.
		</p>
	</section>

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
