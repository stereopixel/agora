<!-- Emberholm's roll (`ThrownDice`): two dice, and Ashfleet's event die with its picture on top. -->
<script lang="ts">
	import ThrownDice, { type Thrown } from '#lib/design/motion/ThrownDice.svelte';
	import { sidesOf } from '#lib/design/motion/dice3d.js';
	import { eventFace } from '#lib/engine/ashfleet.js';
	import { useArt } from '#lib/skins/art.js';
	import { paint } from './paint.js';
	import { ROLL } from './story.js';

	interface Props {
		dice: [number, number];
		/** Ashfleet's event die. */
		face: number | null;
		/** Whose roll: they throw it, in their colour. */
		seat: number;
		who: string;
		/** How long it shows, and the story's pace. */
		ms: number;
		pace: number;
	}
	let { dice, face, seat, who, ms, pace }: Props = $props();
	const art = useArt('emberholm');
	const total = $derived(dice[0] + dice[1]);
	const picture = (f: number) => {
		const e = eventFace(f);
		return paint.part(art(), e.ship ? 'event-ship' : `event-${e.track}`);
	};
	const thrown = $derived<Thrown[]>([
		{ sides: sidesOf(dice[0]), colour: '--die-yellow', pip: '--die-yellow-pip' },
		{ sides: sidesOf(dice[1]), colour: '--die-red', pip: '--die-red-pip' },
		...(face === null
			? []
			: [
					{
						sides: [face, ...[0, 1, 2, 3, 4, 5].filter((f) => f !== face)].map(picture),
						colour: '--die-event',
						pip: '--shadow-ink'
					}
				])
	]);
</script>

<ThrownDice
	throws={[{ seat, who, total, hot: total === 7, dice: thrown }]}
	lands={ROLL.lands}
	{ms}
	{pace}
	to={['.sea-dice']}
/>
