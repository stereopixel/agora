<!-- A die resting at (x, y) (the middle of its underside), showing three faces. -->
<script lang="ts">
	interface Props {
		x: number;
		y: number;
		/** The numbers on top, left and right. */
		faces: [number, number, number];
		size?: number;
		class?: string;
	}
	let { x, y, faces, size = 30, class: klass = '' }: Props = $props();

	const PIPS: [number, number][][] = [
		[[2, 2]],
		[
			[1, 1],
			[3, 3]
		],
		[
			[1, 1],
			[2, 2],
			[3, 3]
		],
		[
			[1, 1],
			[3, 1],
			[1, 3],
			[3, 3]
		],
		[
			[1, 1],
			[3, 1],
			[2, 2],
			[1, 3],
			[3, 3]
		],
		[
			[1, 1],
			[3, 1],
			[1, 2],
			[3, 2],
			[1, 3],
			[3, 3]
		]
	];

	const w = $derived(size);
	const h = $derived(size / 2);
	/** Each face as a transform from a 4×4 square onto it. */
	const sides = $derived(
		[
			{ fill: '--hero-die', m: [w, h, -w, h, 0, -w - 2 * h] },
			{ fill: '--hero-die-2', m: [w, h, 0, w, -w, -w - h] },
			{ fill: '--hero-die-3', m: [w, -h, 0, w, 0, -w] }
		].map((s, i) => ({
			fill: s.fill,
			pips: PIPS[faces[i] - 1],
			m: s.m.map((n, j) => (j < 4 ? n / 4 : n)).join(' ')
		}))
	);
</script>

<g transform="translate({x} {y})">
	<ellipse cx="8" cy="-4" rx={size * 1.35} ry={size * 0.62} fill="var(--hero-shadow)" />
	<g class={klass}>
		{#each sides as s (s.fill)}
			<g transform="matrix({s.m})">
				<rect
					width="4"
					height="4"
					rx="0.45"
					fill="var({s.fill})"
					stroke="var({s.fill})"
					stroke-width="0.16"
				/>
				{#each s.pips as [px, py] (`${px},${py}`)}
					<circle cx={px} cy={py} r="0.38" fill="var(--hero-die-pip)" />
				{/each}
			</g>
		{/each}
	</g>
</g>
