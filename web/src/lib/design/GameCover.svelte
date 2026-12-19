<!-- Box art for a game: its painted cover (`/art/covers/<game>.webp`) on the game's own colour. -->
<script lang="ts">
	import type { GameId } from '#lib/engine/index.js';
	import { artVersion } from '#lib/skins/art.js';

	interface Props {
		game: GameId;
		class?: string;
	}
	let { game, class: klass = '' }: Props = $props();
	const v = artVersion('/art/covers');
</script>

<div
	class="relative overflow-hidden {klass || 'aspect-[16/10]'}"
	style="background: radial-gradient(130% 100% at 30% 0%, var(--game-{game}), var(--game-{game}-2))"
	aria-hidden="true"
>
	<img
		src="/art/covers/{game}.webp{v}"
		alt=""
		class="absolute inset-0 size-full object-cover"
		loading="lazy"
		decoding="async"
	/>
</div>
