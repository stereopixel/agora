<!-- A new age: its deck's back, its name and which way the hands go. -->
<script lang="ts">
	import { paced } from '#lib/design/motion/paced.svelte.js';
	import { useArt } from '#lib/skins/art.js';
	import { AGES, passesLeft } from './data.js';
	import { paint } from './paint.js';

	let { age, to }: { age: number; to: string } = $props();
	const art = useArt('colossi');
</script>

<div class="age" {@attach paced}>
	<div class="pop-sheet sheet">
		<img src={paint.back(age, art())} alt="" />
		<span>
			<b>{AGES[age - 1]}</b>
			Hands go {passesLeft(age) ? '← left' : 'right →'}, yours to {to}
		</span>
	</div>
</div>

<style>
	.age {
		position: absolute;
		z-index: 6;
		inset: 0;
		display: grid;
		place-items: center;
		pointer-events: none;
	}
	.sheet {
		display: flex;
		align-items: center;
		gap: 0.9rem;
		padding: 0.7rem 1.1rem 0.7rem 0.7rem;
		animation: in 260ms ease-out backwards;
	}
	img {
		width: 4.2rem;
		border-radius: 0.4rem;
	}
	b {
		display: block;
		font: 800 1.5rem/1.15 var(--font-brand);
	}
	@keyframes in {
		from {
			opacity: 0;
			transform: translateY(0.6rem);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.sheet {
			animation: none;
		}
	}
</style>
