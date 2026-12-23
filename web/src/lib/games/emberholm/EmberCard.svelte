<!-- An Emberholm development or progress card, open to read, on the shared `GameCard`. -->
<script lang="ts">
	import GameCard from '#lib/design/GameCard.svelte';
	import Icon from '#lib/design/Icon.svelte';

	interface Props {
		art: string;
		name: string;
		kind: string;
		text: string;
		/** The card's colour. */
		tone: string;
		/** Its kind's painted mark (a track's die face); else a star. */
		mark?: string | null;
	}
	let { art, name, kind, text, tone, mark = null }: Props = $props();
</script>

{#snippet lead()}
	{#if mark}<img src={mark} alt="" />{:else}<Icon name="star" size={18} />{/if}
{/snippet}

<GameCard {art} pos="50% 30%" {name} {lead} {kind} {text} {tone} label="{name}: {text}" />
