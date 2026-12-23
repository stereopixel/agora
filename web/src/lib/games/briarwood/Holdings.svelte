<!-- A seat's faction holdings: the Marquise's tracks, the Vagabond's satchel, the Alliance's burrow, the Eyrie's Edict. -->
<script lang="ts">
	import type { BoardActs } from './board-acts.js';
	import { asWanderer, isWanderer } from './data.js';
	import type { CardView, Column, EdictAdd, PublicView } from '#lib/engine/briarwood.js';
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
		pile,
		edictPlan,
		oncolumn,
		onremove,
		acts
	}: {
		pub: PublicView | null;
		seat: number;
		me: number;
		/** Your supporters, for the Alliance's burrow. */
		pile: CardView[];
		/** The Edict cards you plan to add. */
		edictPlan: EdictAdd[];
		/** Your Edict takes the card in hand: pressing a column adds it there. */
		oncolumn?: (column: Column) => void;
		/** Takes a planned card back out of your Edict. */
		onremove?: (card: number) => void;
		/** What your own board's parts do when pressed. */
		acts?: BoardActs;
	} = $props();
	const f = $derived(pub?.players[s]?.faction);
</script>

{#if f === 'marquise' && pub?.marquise}
	<Tracks marquise={pub.marquise} {acts} />
{:else if isWanderer(f) && pub}
	<Satchel pub={asWanderer(pub, f)} part={s === me ? 'rest' : 'all'} {acts} />
{:else if f === 'alliance' && pub?.alliance}
	<Burrow alliance={pub.alliance} supporters={s === me ? pile : null} seat={s} {acts} />
{:else if f === 'cult' && pub?.cult}
	<CultMat cult={pub.cult} seat={s} {acts} />
{:else if f === 'company' && pub?.company}
	<CompanyMat {pub} company={pub.company} seat={s} {acts} />
{:else if f === 'duchy' && pub?.duchy}
	<DuchyMat {pub} seat={s} {acts} />
{:else if f === 'corvid' && pub?.corvid}
	<CorvidMat {pub} seat={s} {acts} />
{:else if f === 'eyrie' && pub?.eyrie}
	<Edict
		edict={pub.edict}
		eyrie={pub.eyrie}
		turn={pub.turn?.seat === s ? pub.turn : null}
		plan={s === me ? edictPlan : []}
		rows
		{oncolumn}
		{onremove}
	/>
{/if}
