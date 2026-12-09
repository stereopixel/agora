<!-- A seat's faction holdings: the Marquise's tracks, the Vagabond's satchel, the Alliance's burrow, the Eyrie's Edict. -->
<script lang="ts">
	import { asWanderer, isWanderer } from './data.js';
	import type { CardView, EdictAdd, PublicView } from '#lib/engine/briarwood.js';
	import Tracks from './Tracks.svelte';
	import Edict from './Edict.svelte';
	import Burrow from './Burrow.svelte';
	import Satchel from './Satchel.svelte';
	import CultMat from './CultMat.svelte';
	import CompanyMat from './CompanyMat.svelte';
	import CorvidMat from './CorvidMat.svelte';
	import DuchyMat from './DuchyMat.svelte';

	let {
		pub,
		seat: s,
		me,
		compact,
		pile,
		edictPlan
	}: {
		pub: PublicView | null;
		seat: number;
		me: number;
		compact: boolean;
		/** Your supporters, for the Alliance's burrow. */
		pile: CardView[];
		/** The Edict cards you plan to add. */
		edictPlan: EdictAdd[];
	} = $props();
	const f = $derived(pub?.players[s]?.faction);
</script>

{#if f === 'marquise' && pub?.marquise}
	<Tracks marquise={pub.marquise} {compact} />
{:else if isWanderer(f) && pub}
	<Satchel pub={asWanderer(pub, f)} part={s === me ? 'rest' : 'all'} {compact} />
{:else if f === 'alliance' && pub?.alliance}
	<Burrow alliance={pub.alliance} supporters={s === me ? pile : null} {compact} />
{:else if f === 'cult' && pub?.cult}
	<CultMat cult={pub.cult} {compact} />
{:else if f === 'company' && pub?.company}
	<CompanyMat company={pub.company} {compact} />
{:else if f === 'duchy' && pub?.duchy}
	<DuchyMat {pub} {compact} />
{:else if f === 'corvid' && pub?.corvid}
	<CorvidMat {pub} {compact} />
{:else if f === 'eyrie' && pub?.eyrie}
	<Edict
		edict={pub.edict}
		eyrie={pub.eyrie}
		turn={pub.turn?.seat === s ? pub.turn : null}
		plan={s === me ? edictPlan : []}
		{compact}
		rows={!compact}
	/>
{/if}
