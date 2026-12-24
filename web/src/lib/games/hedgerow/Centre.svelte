<!--
	The middle of the table, on one grid: what everyone shares, the band that says whose reserve is
	under it, and that reserve. Another player's reserve slides in from the side and stands on a wash
	of their colour. While a score is counted, its card takes the shared row.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { seatVar } from '#lib/design/table/seats.js';
	import type { PublicView } from '#lib/engine/hedgerow.js';
	import Band from './Band.svelte';
	import Common from './Common.svelte';
	import Held from './Held.svelte';
	import { TWITCHER } from './mat.js';
	import type { Moves } from './moves.svelte.js';
	import Reserve from './Reserve.svelte';
	import ScoreTold from './ScoreTold.svelte';
	import type { Scene } from './story.js';
	import SurveyTold from './SurveyTold.svelte';
	import type { useTold } from './told.svelte.js';
	import { turnNow } from './turn.js';
	import TwitcherBoard from './TwitcherBoard.svelte';

	interface Props {
		/** What is drawn: as far as the story has come. */
		pub: PublicView;
		/** What your moves are made on. */
		live: PublicView;
		seen: number;
		me: number;
		wide: boolean;
		motion: boolean;
		/** The story's speed. */
		pace: number;
		/** Room the news takes at the foot. */
		bottom: number;
		scene: Scene | null;
		told: ReturnType<typeof useTold>;
		moves: Moves;
		eggs: ReadonlyMap<string, number>;
		who: (seat: number) => string;
		name: (seat: number) => string;
		avatar: (seat: number) => string | null | undefined;
		isBot: (seat: number) => boolean;
		food?: Snippet;
		goals?: Snippet;
		onread: (id: number) => void;
		onpile: () => void;
		onback: () => void;
	}
	let {
		pub,
		live,
		seen,
		me,
		wide,
		motion,
		pace,
		bottom,
		scene,
		told,
		moves,
		eggs,
		who,
		name,
		avatar,
		isBot,
		food,
		goals,
		onread,
		onpile,
		onback
	}: Props = $props();
	const mine = $derived(seen === me);
	const at = $derived(turnNow(pub));
	const acting = $derived(at?.seat === seen ? at : null);
	const telling = $derived(scene?.kind === 'reserve' && scene.seat === seen ? scene : null);
	const row = $derived(telling ? telling.row : (acting?.habitat ?? null));
	/** Boards come from their owner's side: yours from the left, the others' from the right. */
	const slide = (_: Element, from: number) => ({
		duration: motion ? 260 : 0,
		css: (t: number) => `transform: translateX(${(1 - t) * from}rem); opacity: ${0.55 + 0.45 * t}`
	});
</script>

<div
	class="centre"
	class:wide
	class:theirs={!mine}
	style:padding-bottom="{bottom}px"
	style:--owner={seatVar(seen)}
>
	{#if scene?.kind === 'score'}
		<ScoreTold {scene} {pub} who={who(scene.seat)} {wide} />
	{:else if scene?.kind === 'survey'}
		<SurveyTold {scene} {pub} name={who} {wide} />
	{:else}
		<Common
			pub={moves.mine ? live : pub}
			{wide}
			marks={moves.marks}
			either={moves.either}
			ondeck={() => moves.send({ type: 'drawDeck' })}
			onpath={(slot) => moves.send({ type: 'drawPath', slot })}
			ondie={moves.tapDie}
			{onread}
			{onpile}
			rolling={scene?.kind === 'reserve' && scene.roll}
			{goals}
		/>
	{/if}
	<Band
		{pub}
		seat={seen}
		{mine}
		{wide}
		name={name(seen)}
		avatar={avatar(seen)}
		bot={isBot(seen)}
		doing={!mine && pub.current === seen && pub.phase === 'playing' ? 'Taking a turn' : ''}
		food={wide ? undefined : food}
		onback={scene ? undefined : onback}
	/>
	{#key seen}
		<div class="land" in:slide={mine ? -2.5 : 2.5}>
			{#if pub.twitcher && seen === TWITCHER}
				<TwitcherBoard
					{pub}
					{wide}
					scene={scene?.kind === 'score' ? scene : null}
					counting={told.marks}
				/>
			{:else}
				<Reserve
					player={pub.players[seen]}
					{wide}
					theirs={!mine}
					marks={mine ? moves.marks : null}
					picked={moves.habitat}
					eggs={mine ? eggs : undefined}
					lit={told.lit}
					counting={told.marks}
					{row}
					at={telling?.lit ?? acting?.spot ?? null}
					pointed={mine ? moves.pointed : null}
					onuse={(habitat) => moves.send({ type: 'use', habitat })}
					onspace={moves.tapSpace}
					onspot={moves.tapSpot}
					onread={(p) => onread(p.bird)}
				/>
			{/if}
		</div>
	{/key}
	{#if telling?.showing}
		<Held {...telling.showing} {wide} {motion} {pace} />
	{/if}
</div>

<style>
	.centre {
		display: grid;
		position: relative;
		height: 100%;
		grid-template-columns: minmax(0, 1fr);
		grid-template-rows: minmax(0, 1fr) 2.9rem minmax(0, 3fr);
		gap: 0.2rem;
		border-radius: inherit;
		padding: 0.15rem;
		transition: background-color 260ms;
	}
	.wide {
		grid-template-rows: minmax(0, 1.25fr) 2.5rem minmax(0, 3fr);
		gap: 0.3rem;
		padding: 0.3rem;
	}
	.theirs {
		background: color-mix(in srgb, var(--owner) 55%, transparent);
	}
	.land {
		display: grid;
		min-height: 0;
		grid-template-columns: minmax(0, 0.8fr) repeat(5, minmax(0, 1fr));
		grid-template-rows: repeat(3, minmax(0, 1fr));
		gap: inherit;
	}
	.wide .land {
		grid-template-columns: minmax(0, 0.62fr) repeat(5, minmax(0, 1fr));
	}
	@media (prefers-reduced-motion: reduce) {
		.centre {
			transition: none;
		}
	}
</style>
