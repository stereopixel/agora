<!--
	The landing's first screen, a kraft band: on the left a stamped badge, the headline and the
	table pass (join with a code); on the right the painted game-night table (`/art/site/hero-*.webp`,
	from `art/site/hero.jpeg`) framed like a taped photo, with a slip pinned over its corner (your
	unfinished games, or a practice table to start).
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import JoinBar from './JoinBar.svelte';

	const HERO = [800, 1200, 2400];
	const heroSrc = (w: number) => `/art/site/hero-${w}.webp`;

	interface Props {
		onJoin: (code: string) => void;
		/** How many games there are, for the badge and caption. */
		count: number;
		/** The slip pinned over the photo. */
		slip: Snippet;
	}
	let { onJoin, count, slip }: Props = $props();
</script>

<section class="overflow-hidden border-b-2 border-rule bg-kraft/60">
	<div
		class="mx-auto grid w-full max-w-7xl items-center gap-8 px-4 py-10 md:px-6 md:py-14 lg:grid-cols-12"
	>
		<div class="flex flex-col gap-6 lg:col-span-6">
			<span
				class="stamp -rotate-1 self-start rounded border-2 border-rule bg-ochre-soft px-3 py-1 text-ink"
			>
				{count} board games · in your browser
			</span>
			<h1
				class="font-brand text-[2.5rem] leading-none font-extrabold tracking-tight sm:text-5xl md:text-6xl"
			>
				Pull a box.<br /><span class="text-accent">Deal the table.</span>
			</h1>
			<p class="max-w-lg text-base leading-relaxed text-ink-soft md:text-lg">
				No installs, no sign-up, and the same table controls in every game. Have a code? Show your
				pass below, or pull a box off the shelf.
			</p>
			<JoinBar {onJoin} />
		</div>

		<div class="relative lg:col-span-6 lg:pb-8">
			<div class="photo relative rounded-xl border-2 border-rule bg-surface p-3 pb-4">
				<div class="tape" aria-hidden="true"></div>
				<div class="overflow-hidden rounded-lg border-2 border-rule">
					<img
						src={heroSrc(1200)}
						srcset={HERO.map((w) => `${heroSrc(w)} ${w}w`).join(', ')}
						sizes="(min-width: 1024px) 40vw, 100vw"
						alt=""
						fetchpriority="high"
						class="h-64 w-full object-cover sm:h-80"
					/>
				</div>
				<p class="mt-3 flex items-center justify-between gap-2 px-1 sm:justify-end">
					<span class="stamp text-ink sm:hidden">Game night · any night</span>
					<span class="stamp">{count} boards ready</span>
				</p>
			</div>
			<div class="slip mt-5 sm:absolute sm:-bottom-2 sm:-left-4 sm:mt-0 sm:w-80">
				{@render slip()}
			</div>
		</div>
	</div>
</section>

<style>
	.photo {
		box-shadow: 8px 8px 0 var(--rule);
		rotate: 1deg;
	}
	.slip {
		rotate: -1deg;
	}
	/* masking tape over the photo's top edge */
	.tape {
		position: absolute;
		top: -0.75rem;
		left: 50%;
		z-index: 1;
		width: 6rem;
		height: 1.5rem;
		translate: -50% 0;
		rotate: -2deg;
		background: color-mix(in srgb, var(--ochre-soft) 90%, transparent);
		border: 1px solid color-mix(in srgb, var(--rule) 40%, transparent);
	}
</style>
