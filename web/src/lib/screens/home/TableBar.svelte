<!--
	What every table has in common, said once on the landing: the same bar on top (the table's
	code, Play · Learn, the players, settings) and the one prompt bar where every answer is. Only
	what GameShell really shows is named here.
-->
<script lang="ts">
	const chips = ['Table code', 'Play · Learn', 'Players', 'Settings'];
</script>

<section class="border-y-2 border-rule bg-surface" aria-labelledby="table-bar-title">
	<div
		class="mx-auto flex w-full max-w-7xl flex-col items-start justify-between gap-6 px-4 py-8 md:flex-row md:items-center md:px-6"
	>
		<div>
			<p class="stamp text-accent">One shared table bar</p>
			<h2 id="table-bar-title" class="mt-0.5 font-brand text-2xl font-extrabold">
				Learn one table, play every board
			</h2>
			<p class="mt-1 max-w-xl text-sm text-ink-soft">
				Every game keeps the code, the rules and the players in the same bar on top, and asks what
				you want to do in the same bar at the bottom, so a new game never feels like a new site.
				Bots fill any empty seat.
			</p>
		</div>
		<ul class="flex flex-wrap items-center gap-2" aria-label="On every table">
			{#each chips as c (c)}
				<li class="stamp rounded-lg border-2 border-rule bg-bg px-3 py-2 text-ink">{c}</li>
			{/each}
		</ul>
	</div>
</section>
