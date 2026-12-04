<!-- The rocks and dune crests of `scenery.ts`, inside the board's SVG. Decoration only. -->
<script lang="ts">
	import type { Mark } from './scenery.js';

	let { marks }: { marks: Mark[] } = $props();
</script>

<g aria-hidden="true" pointer-events="none">
	{#each marks as m, i (i)}
		<g transform="translate({m.x} {m.y}) scale({m.s})">
			{#if m.kind === 'rocks'}
				<path
					d="M-.4 .18-.28-.1-.08-.16 .06 .18ZM.02 .18 .14-.02 .32 .02 .4 .18Z"
					fill="var(--dr-line)"
					opacity="0.55"
				/>
				<path d="M-.28-.1-.08-.16-.14 0Z" fill="white" opacity="0.14" />
			{:else}
				<path
					d="M-.45 .08Q-.2-.2 .1-.02M-.1 .24Q.15 .02 .45 .16"
					fill="none"
					stroke="white"
					stroke-opacity="0.13"
					stroke-width="0.06"
					stroke-linecap="round"
				/>
			{/if}
		</g>
	{/each}
</g>
