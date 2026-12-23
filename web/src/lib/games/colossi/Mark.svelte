<!-- One of Colossi's things (`symbols.ts`) as its painted mark, with its number beside it. -->
<script lang="ts">
	import { useArt } from '#lib/skins/art.js';
	import { paint } from './paint.js';
	import { CS, type CoSymbol } from './symbols.js';

	interface Props {
		of: CoSymbol;
		size?: number;
		/** Beside it, bold. */
		n?: number | string;
		/** Said for it; nothing when the words are next to it. */
		label?: string;
	}
	let { of, size = 18, n, label }: Props = $props();
	const art = useArt('colossi');
</script>

<span class="mark" title={label ?? CS.of[of].name[0]}>
	<img
		src={paint.mark(of, art())}
		alt={label ?? (n === undefined ? CS.of[of].name[0] : '')}
		width={size}
		height={size}
		draggable="false"
	/>{#if n !== undefined}<b class="num">{n}</b>{/if}
</span>

<style>
	.mark {
		display: inline-flex;
		flex: none;
		align-items: center;
		gap: 0.15em;
		line-height: 1;
	}
	img {
		flex: none;
		object-fit: contain;
	}
</style>
