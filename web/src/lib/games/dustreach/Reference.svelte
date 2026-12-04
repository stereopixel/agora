<!-- Dustreach's player aid: costs and ranges from the engine's tables. -->
<script lang="ts">
	import { CELLS, RULES } from './data.js';
	/** One line per row, from the engine's map (`RULES.md` R1.2a). */
	const rows = Array.from({ length: 9 }, (_, i) => {
		const r = CELLS.filter((c) => c.row === i);
		return {
			n: i + 1,
			count: r.length,
			col: r[0].col,
			first: r[0].index + 1,
			last: r[r.length - 1].index + 1
		};
	});
</script>

<div class="flex flex-col gap-6 text-sm">
	<section>
		<h3 class="font-semibold">Units</h3>
		<table class="ref-table mt-2">
			<thead><tr><th>Unit</th><th>Gold</th><th>Hits</th><th>Reach</th></tr></thead>
			<tbody>
				{#each RULES.units as u (u.name)}
					<tr>
						<th scope="row">{u.name}</th>
						<td>{u.gold}</td>
						<td>{u.capacity}</td>
						<td>{u.range === 0 ? 'rail' : u.range}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</section>
	<section>
		<h3 class="font-semibold">Time</h3>
		<ol class="ref-steps mt-2">
			<li>Railway: 2 TP (+1 into hills in box B), costs 1 coal and 1 iron.</li>
			<li>Mine 2, Recruit 2, Buy unit 1, Trade 1 a step, Farm 1 each.</li>
			<li>Attack: 1 for each of infantry, cars, artillery in the force.</li>
			<li>Repeat a box: 1 gold per cube already in it.</li>
			<li>Sleepers: two Old One cards every step; Revelation on lit spaces.</li>
			<li>Each fight: 3 Sanity, cubes placed by you, withdraw between cards.</li>
		</ol>
	</section>
	<section>
		<h3 class="font-semibold">The map</h3>
		<p class="mt-1 text-xs text-ink-soft">
			Columns are half a hex wide, so a hex covers two. The widest row starts at column 1; each row
			away from it starts one column further right. Press Grid on the board to see the numbers.
			Water beside a Port is only a bay.
		</p>
		<table class="ref-table mt-2">
			<thead><tr><th>Row</th><th>Hexes</th><th>Starts at column</th><th>Numbers</th></tr></thead>
			<tbody>
				{#each rows as r (r.n)}
					<tr>
						<th scope="row">{r.n}</th><td>{r.count}</td><td>{r.col}</td><td>{r.first}–{r.last}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</section>
	<section>
		<h3 class="font-semibold">Scoring</h3>
		<p class="mt-1 text-xs text-ink-soft">
			Un-blighted farm 2, phosphate 3, slain Sleepers, cards. The Sleepers score their tiles (double
			if never revealed) and 1 per blighted farm, and win ties.
		</p>
	</section>
</div>
