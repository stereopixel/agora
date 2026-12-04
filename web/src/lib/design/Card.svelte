<!--
	A standard playing card, face up or face down. Size it with a width class; the height
	follows the 5:7 ratio. Built to be read in a tight fan: the top-left index is large and
	carries everything (rank over suit). Purely visual: wrap it in a button to make it playable.
	The back takes `--back-a`/`--back-b` (skins); the four-colour deck is a preference.
-->
<script lang="ts" module>
	export type Suit = 'clubs' | 'diamonds' | 'spades' | 'hearts';

	export const SUIT_PATH: Record<Suit, string> = {
		hearts:
			'M12 21.2c-.4 0-7.6-4.5-9.6-9.1C1 8.6 3 4.6 6.7 4.6c2.2 0 3.6 1.2 4.4 2.6.1.2.3.3.9.3s.8-.1.9-.3c.8-1.4 2.2-2.6 4.4-2.6 3.7 0 5.7 4 4.3 7.5-2 4.6-9.2 9.1-9.6 9.1z',
		diamonds: 'M12 1.8 19.6 12 12 22.2 4.4 12z',
		spades:
			'M12 1.8c-2.6 3.7-8.8 7-8.8 11.6 0 2.6 2 4.6 4.5 4.6 1.6 0 2.9-.7 3.6-1.8L10 22.2h4l-1.3-6c.7 1.1 2 1.8 3.6 1.8 2.5 0 4.5-2 4.5-4.6 0-4.6-6.2-7.9-8.8-11.6z',
		clubs:
			'M12 2.2a4.4 4.4 0 0 0-3.9 6.5 4.4 4.4 0 1 0 2.6 7.3L9.3 22.2h5.4L13.3 16a4.4 4.4 0 1 0 2.6-7.3A4.4 4.4 0 0 0 12 2.2z'
	};

	/** The ink a suit is printed in, two- or four-colour. */
	export function suitColour(suit: Suit, four: boolean): string {
		if (suit === 'hearts') return 'var(--card-red)';
		if (suit === 'spades') return 'var(--card-black)';
		if (suit === 'diamonds') return four ? 'var(--card-blue)' : 'var(--card-red)';
		return four ? 'var(--card-green)' : 'var(--card-black)';
	}

	export const rankText = (r: number) => ({ 11: 'J', 12: 'Q', 13: 'K', 14: 'A' })[r] ?? String(r);
</script>

<script lang="ts">
	import { prefs } from '#lib/prefs.svelte.js';

	interface Props {
		/** Null shows the back. */
		face: { suit: Suit; rank: number } | null;
		class?: string;
		style?: string;
	}

	let { face, class: klass = '', style = '' }: Props = $props();

	const colour = $derived(face ? suitColour(face.suit, prefs.fourColour) : '');
	const court = $derived(!!face && face.rank >= 11 && face.rank <= 13);
</script>

{#if face}
	<div
		class="card relative aspect-[5/7] overflow-hidden bg-card shadow-card {klass}"
		style="color: {colour}; {style}"
		aria-hidden="true"
	>
		<div class="index absolute top-[5%] left-[8%] flex flex-col items-center">
			<span class="rank">{rankText(face.rank)}</span>
			<svg viewBox="0 0 24 24" class="pip-sm" fill="currentColor">
				<path d={SUIT_PATH[face.suit]} />
			</svg>
		</div>
		{#if court}
			<div class="frame absolute inset-[5%] left-[30%] rounded-[7%/5%]"></div>
		{/if}
		<svg viewBox="0 0 24 24" class="absolute right-[9%] bottom-[8%] w-[52%]" fill="currentColor">
			<path d={SUIT_PATH[face.suit]} />
		</svg>
		{#if court}
			<span class="court absolute top-[22%] right-[12%]">{rankText(face.rank)}</span>
		{/if}
	</div>
{:else}
	<div
		class="card back relative aspect-[5/7] overflow-hidden shadow-card {klass}"
		{style}
		aria-hidden="true"
	>
		<div class="absolute inset-[7%] rounded-[6%/4.5%] border border-white/25"></div>
	</div>
{/if}

<style>
	.card {
		container-type: inline-size;
		border-radius: 8% / 5.7%;
		box-shadow:
			0 0 0 1px var(--card-edge),
			var(--shadow-card);
	}
	.index {
		line-height: 0.9;
		font-size: max(11px, 30cqw);
	}
	.rank {
		font-weight: 700;
		letter-spacing: -0.06em;
		font-feature-settings: 'tnum' 0;
	}
	.pip-sm {
		width: 0.72em;
		height: 0.72em;
		margin-top: 0.08em;
	}
	.frame {
		border: 1.5px solid currentColor;
		opacity: 0.22;
		background: color-mix(in srgb, currentColor 6%, transparent);
	}
	.court {
		font-size: 26cqw;
		font-weight: 700;
		line-height: 1;
		opacity: 0.85;
	}
	.back {
		box-shadow:
			0 0 0 1px rgb(0 0 0 / 0.25),
			var(--shadow-card);
		background:
			radial-gradient(circle at 50% 50%, rgb(255 255 255 / 0.16) 0 9%, transparent 9.5%),
			repeating-linear-gradient(45deg, rgb(255 255 255 / 0.07) 0 1.5px, transparent 1.5px 7px),
			linear-gradient(160deg, var(--back-a), var(--back-b));
	}
</style>
