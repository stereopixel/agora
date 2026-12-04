<!--
	One production die. Plain in the base game; in Ashfleet the two dice are yellow and red, because
	the red one decides who draws on a gate (A2.2). `ring` outlines it in an opened gate's colour.
	Sized by the parent through `--die-size` (default 1.6rem).
-->
<script lang="ts" module>
	export type DieTone = 'plain' | 'yellow' | 'red';

	const PIPS: Record<number, [number, number][]> = {
		1: [[12, 12]],
		2: [
			[7, 7],
			[17, 17]
		],
		3: [
			[7, 7],
			[12, 12],
			[17, 17]
		],
		4: [
			[7, 7],
			[17, 7],
			[7, 17],
			[17, 17]
		],
		5: [
			[7, 7],
			[17, 7],
			[12, 12],
			[7, 17],
			[17, 17]
		],
		6: [
			[7, 6],
			[17, 6],
			[7, 12],
			[17, 12],
			[7, 18],
			[17, 18]
		]
	};
</script>

<script lang="ts">
	interface Props {
		n: number;
		tone?: DieTone;
		/** A colour (a CSS var) to ring the die with. */
		ring?: string | null;
		title?: string;
		class?: string;
	}
	let { n, tone = 'plain', ring = null, title, class: klass = '' }: Props = $props();
</script>

<svg
	viewBox="0 0 24 24"
	class="die {tone} {klass}"
	class:ringed={ring}
	style={ring ? `--ring: ${ring}` : undefined}
	aria-hidden="true"
>
	{#if title}<title>{title}</title>{/if}
	<rect x="1.5" y="1.5" width="21" height="21" rx="5" />
	{#each PIPS[n] ?? [] as [x, y], i (i)}<circle cx={x} cy={y} r="2.1" />{/each}
</svg>

<style>
	.die {
		width: var(--die-size, 1.6rem);
		height: var(--die-size, 1.6rem);
		flex: none;
		overflow: visible;
	}
	.die rect {
		fill: var(--surface);
		stroke: var(--line-strong);
		stroke-width: 1.2;
	}
	.die circle {
		fill: var(--ink);
	}
	.yellow rect {
		fill: var(--die-yellow);
		stroke: color-mix(in oklab, var(--die-yellow) 70%, black);
	}
	.yellow circle {
		fill: var(--die-yellow-pip);
	}
	.red rect {
		fill: var(--die-red);
		stroke: color-mix(in oklab, var(--die-red) 70%, black);
	}
	.red circle {
		fill: var(--die-red-pip);
	}
	.ringed {
		border-radius: 0.45rem;
		box-shadow: 0 0 0 2px var(--ring);
	}
</style>
