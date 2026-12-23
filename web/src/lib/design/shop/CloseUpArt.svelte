<!-- A look's close-up (`skins/closeup.ts`) drawn as one picture. -->
<script lang="ts">
	import type { CloseUp } from '#lib/skins/closeup.js';

	interface Props {
		scene: CloseUp;
		/** Says what it shows; without it, it's decoration (a button's thumbnail). */
		alt?: string;
		class?: string;
	}
	let { scene, alt, class: klass = '' }: Props = $props();
	const v = $derived(scene.view);
</script>

<svg
	viewBox={v.join(' ')}
	class="block aspect-[8/5] w-full bg-kraft {klass}"
	role={alt ? 'img' : undefined}
	aria-label={alt}
	aria-hidden={alt ? undefined : 'true'}
>
	{#if scene.back}
		<image
			href={scene.back}
			x={v[0]}
			y={v[1]}
			width={v[2]}
			height={v[3]}
			preserveAspectRatio="xMidYMid slice"
		/>
	{/if}
	{#each scene.pics as p, i (i)}
		<image
			href={p.src}
			x={p.x}
			y={p.y}
			width={p.w}
			height={p.h}
			preserveAspectRatio={p.fill ? 'none' : 'xMidYMid meet'}
		/>
	{/each}
</svg>
