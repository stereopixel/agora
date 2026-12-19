<!--
	The landing's first screen: a night band with the headline, join and host on the left and the
	painted table (`/art/site/hero-*.webp`, from `art/site/hero.jpeg`) behind it, faded to night on
	the headline's side. The band stays dark in both modes so the art reads the same.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import JoinBar from './JoinBar.svelte';

	const HERO = [800, 1200, 2400];
	const heroSrc = (w: number) => `/art/site/hero-${w}.webp`;

	interface Props {
		onJoin: (code: string) => void;
		/** Games to get back to, under the actions. */
		resume?: Snippet;
	}
	let { onJoin, resume }: Props = $props();
</script>

<section class="hero relative overflow-hidden bg-night text-on-night">
	<img
		src={heroSrc(1200)}
		srcset={HERO.map((w) => `${heroSrc(w)} ${w}w`).join(', ')}
		sizes="100vw"
		alt=""
		fetchpriority="high"
		class="absolute inset-0 size-full object-cover object-[62%_50%] md:object-right"
	/>
	<div class="scrim" aria-hidden="true"></div>
	<div
		class="relative mx-auto grid w-full max-w-6xl items-center gap-6 px-4 py-10 sm:px-8 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:py-16"
	>
		<div class="relative z-10">
			<h1 class="font-brand text-[2.5rem] leading-[1.04] font-extrabold sm:text-[3.5rem]">
				Game night,<br />any night
			</h1>
			<p class="mt-4 max-w-[30rem] text-lg leading-relaxed text-on-night-soft">
				Pick a game, send your friends a code and play right in the browser. No downloads, no
				sign-up.
			</p>
			<JoinBar {onJoin} />
			{#if resume}<div class="mt-5 grid max-w-md gap-2">{@render resume()}</div>{/if}
		</div>
	</div>
</section>

<style>
	.hero::before {
		content: '';
		position: absolute;
		inset: 0;
		background: radial-gradient(
			60% 80% at 75% 55%,
			color-mix(in srgb, var(--night-accent) 14%, transparent),
			transparent 70%
		);
		pointer-events: none;
	}
	.scrim {
		position: absolute;
		inset: 0;
		background: linear-gradient(
			90deg,
			color-mix(in srgb, var(--night) 92%, transparent) 15%,
			color-mix(in srgb, var(--night) 60%, transparent) 42%,
			transparent 65%
		);
	}
	@media (max-width: 767.98px) {
		.scrim {
			background: linear-gradient(
				180deg,
				color-mix(in srgb, var(--night) 55%, transparent),
				color-mix(in srgb, var(--night) 80%, transparent) 40%,
				var(--night) 62%
			);
		}
	}
</style>
