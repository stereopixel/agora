<!--
	Driftwake's setting, behind the cards and to every edge of the stage: stars and two faint
	nebulae. Fixed by arithmetic (the same every render); decoration only.
-->
<script lang="ts">
	const STARS = Array.from({ length: 260 }, (_, i) => ({
		x: (i * 617 + (i % 13) * 41) % 1600,
		y: (i * 389 + (i % 7) * 113) % 1000,
		r: i % 29 === 0 ? 2.4 : i % 7 === 0 ? 1.6 : 0.9,
		o: 0.25 + (i % 5) * 0.13
	}));
	const CLOUDS = [
		{ x: 280, y: 240, r: 520, tone: 'var(--dw-crew)' },
		{ x: 1340, y: 760, r: 600, tone: 'var(--dw-thruster)' },
		{ x: 1180, y: 120, r: 300, tone: 'var(--dw-hollins)' }
	];
</script>

<svg
	viewBox="0 0 1600 1000"
	preserveAspectRatio="xMidYMid slice"
	class="pointer-events-none absolute inset-0 size-full"
	aria-hidden="true"
>
	<defs>
		{#each CLOUDS as c, i (i)}
			<radialGradient id="dw-cloud-{i}">
				<stop offset="0" stop-color={c.tone} stop-opacity="0.28" />
				<stop offset="1" stop-color={c.tone} stop-opacity="0" />
			</radialGradient>
		{/each}
	</defs>
	{#each CLOUDS as c, i (i)}
		<circle cx={c.x} cy={c.y} r={c.r} fill="url(#dw-cloud-{i})" />
	{/each}
	{#each STARS as s, i (i)}
		<circle cx={s.x} cy={s.y} r={s.r} fill="var(--dw-card)" opacity={s.o} />
	{/each}
</svg>
