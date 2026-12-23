<!-- Your own card on a wide screen: your points out of the goal, your longest run, your guard. -->
<script lang="ts">
	import YourCard from '#lib/design/table/YourCard.svelte';
	import type { PublicView } from '#lib/engine/emberholm.js';
	import type { TableWatch } from '../watch.svelte.js';
	import type { matFor } from './mat.js';
	import { paint } from './paint.js';

	interface Props {
		watch: TableWatch;
		pub: PublicView;
		mat: ReturnType<typeof matFor>;
		me: number;
		root: string;
		compact: boolean;
	}
	let { watch, pub, mat, me, root, compact }: Props = $props();
</script>

<YourCard
	seat={me}
	{compact}
	avatar={watch.avatar(me)}
	profile={watch.publicProfile(me)}
	portrait={paint.piece(root, 'settlement', me)}
	score={mat.score}
	goal={mat.goal}
	scoreTip={mat.points?.map((p) => `${p.label} ${p.points}`).join(' · ')}
	turn={pub.current === me && pub.phase !== 'over'}
	stats={[
		{
			value: pub.players[me].roadLen,
			// the longest unbroken run, what Longest road counts
			label: 'in a row',
			pic: paint.piece(root, 'road', me)
		},
		pub.ashfleet
			? {
					value: pub.ashfleet.players[me].strength,
					label: 'guards',
					pic: paint.piece(root, 'militia', me)
				}
			: {
					value: pub.players[me].knights,
					label: 'knights',
					pic: paint.card(root, 'knight')
				}
	]}
>
	{#snippet under()}
		<small>of {mat.goal}</small>
		{#if mat.hidden}<small>+{mat.hidden} hidden</small>{/if}
	{/snippet}
</YourCard>
