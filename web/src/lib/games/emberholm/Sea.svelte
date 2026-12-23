<!--
	The stage: the island in a sea that fills the rest, the dice (and in Ashfleet the fleet and your
	city tracks) floating in the sea's corners, and what a story step draws over them.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { Director } from '#lib/design/motion/director.svelte.js';
	import PanZoom from '#lib/design/table/PanZoom.svelte';
	import Stage, { type StageRoom } from '#lib/design/table/Stage.svelte';
	import { mapOf, type PublicView } from '#lib/engine/emberholm.js';
	import { TRACK_NAMES } from '#lib/engine/ashfleet.js';
	import type { KeepOut, View } from '../fit.js';
	import type { News } from '../news.svelte.js';
	import type { TableWatch } from '../watch.svelte.js';
	import type { AshUi } from './ashfleet/controller.svelte.js';
	import { ashNote } from './ashfleet/note.js';
	import type { AshCtx } from './ashfleet/reasons.js';
	import Tracks from './ashfleet/Tracks.svelte';
	import Board from './Board.svelte';
	import type { Geometry } from './Board.types.js';
	import type { Moves } from './moves.svelte.js';
	import { gateOf, rollKeyOf, rollLabel } from './roll.js';
	import SceneView from './SceneView.svelte';
	import SeaHud from './SeaHud.svelte';
	import type { Scene, Seen } from './story.js';
	import StoryMarks from './StoryMarks.svelte';
	import SeaLayer from './tidewild/SeaLayer.svelte';
	import type { Tutor } from './tutor.svelte.js';
	import YourBadges from './YourBadges.svelte';

	interface Props {
		pub: PublicView;
		watch: TableWatch;
		director: Director<Seen>;
		/** What the story's step draws on the island. */
		scene: Scene | null;
		moves: Moves;
		ashUi: AshUi;
		/** Set when the table plays Ashfleet. */
		ashCtx: AshCtx | null;
		tutor: Tutor;
		news: News;
		wide: boolean;
		/** The table shows the latest update: you can act. */
		caughtUp: boolean;
		/** The sea has room for your city tracks. */
		roomy: boolean;
		tray?: Snippet;
		dock?: Snippet;
	}
	let {
		pub,
		watch,
		director,
		scene,
		moves,
		ashUi,
		ashCtx,
		tutor,
		news,
		wide,
		caughtUp,
		roomy = $bindable(),
		tray,
		dock
	}: Props = $props();
	const { me, name, who, avatar } = $derived(watch);

	const ash = $derived(pub.ashfleet);
	const tide = $derived(pub.tidewild);
	const isTide = $derived(pub.expansions.includes('tidewild'));
	const ghost = $derived(moves.pending.last?.ghost ?? null);
	/** What floats in the sea's corners. */
	let hud = $state<KeepOut[]>([]);
	/** The dice are tumbling over the board: the ones beside it wait for them to land. */
	const tumbling = $derived(scene?.kind === 'roll' && director.held.has('dice'));
	const gate = $derived(gateOf(pub));
	const rolled = $derived(
		pub.dice && (pub.phase === 'main' || pub.phase === 'roll') && !tumbling
			? pub.dice[0] + pub.dice[1]
			: null
	);
</script>

{#snippet overBoard()}
	<span class="bank" data-bank></span>
	{#if director.boardPart && scene}
		{#key director.boardPart.id}
			<SceneView {scene} {me} {who} {name} pace={director.pace} />
		{/key}
	{/if}
{/snippet}

{#snippet pieces(geo: Geometry)}
	<YourBadges {geo} buildings={pub.buildings} {me} avatar={avatar(me)} />
	{#key director.boardPart?.id}<StoryMarks {geo} {scene} pace={director.pace} />{/key}
	{#if tide}<SeaLayer {geo} {ghost} />{/if}
{/snippet}

{#snippet island(room: StageRoom, transformView?: (base: View) => View)}
	{#if pub.terrain.length}
		<Board
			map={mapOf(pub)}
			terrain={pub.terrain}
			tokens={pub.tokens}
			landings={pub.landings}
			robber={pub.robber}
			buildings={pub.buildings}
			roads={pub.roads}
			{ash}
			{tide}
			corners={tutor.only('corner', moves.corners)}
			sides={tutor.only('side', moves.sides)}
			hexes={tutor.only('hex', moves.hexes)}
			quiet={caughtUp ? moves.guards : []}
			ready={caughtUp ? moves.ready : []}
			picked={ashUi.picked ?? ashUi.spot ?? moves.openingCorner}
			cornerNote={(c) => (ash ? ashNote(ash, pub.buildings, name, c) : '')}
			hexLabel={moves.picking?.hexLabel ??
				(isTide ? 'Move the robber or corsair to' : 'Move the robber to')}
			sideLabel={moves.picking?.sideLabel ?? (isTide ? 'Route on' : 'Road on')}
			{ghost}
			{rolled}
			oncorner={(c) => tutor.guard('corner', c, () => moves.oncorner(c))}
			onside={(x) => tutor.guard('side', x, () => moves.onside(x))}
			onhex={(h) => tutor.guard('hex', h, () => moves.onhex(h))}
			{name}
			sea={{ w: room.w, h: room.h, keep: [...hud, ...room.keep] }}
			over={pieces}
			paying={scene?.kind === 'pay' ? scene.hexes : null}
			{transformView}
			class="absolute inset-0 h-full w-full"
		/>
	{/if}
{/snippet}

{#snippet cities()}
	{#if ashCtx}<Tracks ui={ashUi} ctx={ashCtx} {name} list />{/if}
{/snippet}

<div class="stage flex min-h-0 flex-1 flex-col">
	<Stage {news} over={overBoard} {tray} {dock}>
		{#snippet children(room: StageRoom)}
			<SeaHud
				dice={{
					dice: pub.dice ?? null,
					ash: !!ashCtx,
					face: ash?.event ?? null,
					gate:
						gate && pub.dice
							? {
									ring: `var(--ash-${gate.track})`,
									title: `Red ${pub.dice[1]}: ${TRACK_NAMES[gate.track]} level ${gate.level} or more draws a card`
								}
							: null,
					tumbling,
					rollKey: rollKeyOf(pub),
					caption: pub.phase === 'opening' ? 'Opening' : `Turn ${pub.turn ?? 0}`,
					label: rollLabel(pub)
				}}
				fleet={ash}
				width={room.w}
				under={wide}
				bind:roomy
				cities={roomy && ashCtx ? cities : undefined}
				bind:keep={hud}
			/>
			<PanZoom {room} of="the island" still={wide} buttons={false} children={island} />
		{/snippet}
	</Stage>
</div>

<style>
	/* the whole stage is sea: the board draws it, and this carries it round the rest */
	.stage {
		--table: var(--eh-sea);
		background: var(--eh-sea-2);
		/* the sea is dark: the trade panel needs more of its paper to read, and still shows it */
		--dock-wash: color-mix(in srgb, var(--surface) 58%, transparent);
		color: var(--ink);
	}
	/* where the bank's cards come from and go: the foot of the sea */
	.bank {
		position: absolute;
		bottom: 0.5rem;
		left: 50%;
		width: 2rem;
		height: 1rem;
	}
</style>
