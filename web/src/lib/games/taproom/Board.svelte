<!--
	One seat's tavern, laid out as on the printed Tavern Board: the tables along the top (Regulars,
	Guests and a stack of Nobles lie on them), the Server and the bar with the Cashbox and Monk,
	Beer Storage on the right, the Dishwasher, Safe, Bartender and Barrel along the bottom and the
	Brewer. Tiles show what they do now and what flipping them adds; dice lie on the spaces they
	were put on. Tap a loose die and then a glowing space; tap a die on the board to take it back
	(while planning) or collect (while serving). `seat` may be someone else's: then it only shows.
-->
<script lang="ts">
	import {
		TILE_NAME,
		sameSpace,
		type Action,
		type Die as DieT,
		type PublicView,
		type Space,
		type Tile
	} from '#lib/engine/taproom.js';
	import CardFace from './CardFace.svelte';
	import Chip from './Chip.svelte';
	import DieView from './Die.svelte';
	import { seatedOf, tileOf } from './data.js';
	import { canPlace, diceAt, ofType, spacesFor, upgradable } from './plan.js';
	import type { Planner } from './planner.svelte.js';

	interface Props {
		pub: PublicView;
		/** The tavern shown. */
		seat: number;
		me: number;
		plan: Planner;
		/** Height the board may take on a wide window (it scrolls on a phone); 0: no limit. */
		height?: number;
	}
	let { pub, seat, me, plan, height = 0 }: Props = $props();

	const p = $derived(pub.players[seat]);
	const yours = $derived(seat === me);
	const legal = $derived(yours ? plan.legal : []);
	const up = (t: Tile) => p.upgraded[TILES.indexOf(t)];
	const TILES: Tile[] = [
		'tables',
		'server',
		'cashbox',
		'monk',
		'dishwasher',
		'safe',
		'barrel',
		'brewer',
		'storage'
	];

	// The art is drawn on a fixed 724 × 452 board and scaled to the room it has.
	const AW = 724;
	const AH = 452;
	let width = $state(0);
	let tablesH = $state(0);
	const fitW = $derived(width > 0 ? width / AW : 1);
	/** A phone scrolls: the art takes the width. A wide window fits the art in what is left. */
	const scale = $derived(
		width < 640 || !height
			? Math.min(1.4, fitW)
			: Math.min(1.4, fitW, Math.max(0.5, (height - tablesH - 10) / AH))
	);

	const slots = $derived(p.tables);
	/** Four tables across on a phone (they wrap beyond), up to six on a wide window. */
	const cardW = $derived.by(() => {
		const per = width < 640 ? 4 : Math.min(Math.max(slots.length + 1, 4), 6);
		return Math.max(
			64,
			Math.min(width < 640 ? 90 : 88, Math.floor(((width || 360) - 8 * (per - 1)) / per))
		);
	});

	const dropsOn = (space: Space) =>
		yours && plan.selected !== null && canPlace(legal, plan.selected, space);
	/** A space the selected die may go to, as a hint on every glowing target. */
	const hot = $derived(plan.selected === null ? [] : spacesFor(legal, plan.selected));
	const isHot = (s: Space) => hot.some((h) => sameSpace(h, s));
	const flippable = $derived(yours && plan.mode === 'upgrade' ? upgradable(legal) : []);
	const deniable = $derived(yours ? ofType(legal, 'deny').map((a) => a.table) : []);

	/** A die on this space the player may take back (planning) or collect (serving). */
	const takeable = (space: Space) => (yours && plan.myMove ? diceAt(p, space)[0] : undefined);
	const takeLabel = (what: string) =>
		`${pub.phase === 'plan' ? 'Take back' : 'Collect'} the die on ${what}`;
	const tableSpace = (index: number): Space => ({ type: 'table', index });
	const boostFor = (d: DieT, index: number) => {
		const t = slots[index];
		const s = t ? seatedOf(t.face) : null;
		return s && d.value < s.die ? s.die - d.value : 0;
	};
</script>

{#snippet dice(space: Space, size: number, boost?: (d: DieT) => number)}
	{#each diceAt(p, space) as d (d.id)}
		<DieView
			value={d.value}
			seat={d.white ? null : seat}
			{size}
			boost={boost?.(d) ?? 0}
			label={`Die showing ${d.value}`}
		/>
	{/each}
{/snippet}

{#snippet tile(
	t: Tile | null,
	x: number,
	y: number,
	w: number,
	h: number,
	tone: 'wood' | 'stone' | 'water' | 'bar',
	label: string,
	space: Space | null,
	body: import('svelte').Snippet
)}
	{@const flipped = t !== null && up(t)}
	{@const canFlip = t !== null && flippable.includes(t)}
	<div
		class="tile {tone}"
		class:flipped
		class:hot={space && isHot(space)}
		class:flip={canFlip}
		style="left:{x}px; top:{y}px; width:{w}px; height:{h}px"
	>
		<span class="tname">{label}</span>
		{#if t !== null && !flipped}
			<span class="cost" title="Flip for {tileOf(t).cost} Thalers">
				<Chip kind="thaler" n={tileOf(t).cost} size={22} />
			</span>
		{:else if t !== null}
			<span class="flipped-mark" title="Flipped">flipped</span>
		{/if}
		<span class="body">{@render body()}</span>
		{#if space && dropsOn(space)}
			<button
				type="button"
				class="drop"
				aria-label="Put the die on the {label}"
				onclick={() => plan.tapSpace(space)}
			></button>
		{:else if space && takeable(space)}
			<button
				type="button"
				class="drop take"
				aria-label={takeLabel(`the ${label}`)}
				onclick={() => plan.tapPlaced(takeable(space)!)}
			></button>
		{/if}
		{#if canFlip && t !== null}
			<button
				type="button"
				class="drop"
				aria-label="Flip the {TILE_NAME[t]}"
				onclick={() => plan.tapTile(t)}
			></button>
		{/if}
	</div>
{/snippet}

<div class="board" bind:clientWidth={width} data-board-seat={seat}>
	<!-- the tables: what lies on them and the dice that serve them -->
	<ul class="tables" aria-label="Tables" bind:clientHeight={tablesH}>
		{#each slots as t, i (i)}
			{@const sp = tableSpace(i)}
			<li class="slot" class:hot={isHot(sp)}>
				{#if t}
					<CardFace face={t.face} count={t.count} width={cardW} glow={deniable.includes(i)}>
						<span class="on">
							{@render dice(sp, Math.round(cardW * 0.4), (d) => boostFor(d, i))}
						</span>
					</CardFace>
				{:else}
					<span class="free" style="width:{cardW}px; height:{Math.round(cardW * 1.5)}px">
						Free table
					</span>
				{/if}
				{#if yours && dropsOn(sp)}
					<button
						type="button"
						class="drop round"
						aria-label="Put the die on table {i + 1}"
						onclick={() => plan.tapSpace(sp)}
					></button>
				{:else if takeable(sp)}
					<button
						type="button"
						class="drop round take"
						aria-label={takeLabel(`table ${i + 1}`)}
						onclick={() => plan.tapPlaced(takeable(sp)!)}
					></button>
				{:else if yours && deniable.includes(i)}
					<button
						type="button"
						class="drop round"
						aria-label="Send away the guest at table {i + 1}"
						onclick={() => plan.send({ type: 'deny', table: i })}
					></button>
				{/if}
			</li>
		{/each}
		{#if !up('tables')}
			<li class="slot locked" class:flip={flippable.includes('tables')}>
				<span class="free" style="width:{cardW}px; height:{Math.round(cardW * 1.5)}px">
					<Chip kind="thaler" n={tileOf('tables').cost} size={22} />
					a fourth table
				</span>
				{#if flippable.includes('tables')}
					<button
						type="button"
						class="drop round"
						aria-label="Flip the Tables"
						onclick={() => plan.tapTile('tables')}
					></button>
				{/if}
			</li>
		{/if}
	</ul>

	<div class="art" style="height:{AH * scale}px">
		<div class="canvas" style="width:{AW}px; height:{AH}px; transform: scale({scale})">
			{#snippet serverBody()}
				<span class="line">+1 die per Server drawn</span>
				{#if p.drawn[2] > 0}<span class="drawn">{p.drawn[2]} drawn</span>{/if}
			{/snippet}
			{@render tile('server', 0, 0, 117, 138, 'wood', 'Server', null, serverBody)}

			{#snippet cashBody()}
				<span class="line">
					<Chip kind="thaler" n={up('cashbox') ? 3 : 1} size={22} /> for any die
				</span>
				<span class="dice">{@render dice({ type: 'cashbox' }, 32)}</span>
			{/snippet}
			{@render tile(
				'cashbox',
				122,
				135,
				100,
				112,
				'wood',
				'Cashbox',
				{ type: 'cashbox' },
				cashBody
			)}

			{#snippet monkBody()}
				<span class="line">each 5: {up('monk') ? 2 : 1} step{up('monk') ? 's' : ''}</span>
				<span class="dice">{@render dice({ type: 'monk' }, 28)}</span>
			{/snippet}
			{@render tile('monk', 258, 135, 108, 112, 'wood', 'Monk', { type: 'monk' }, monkBody)}

			<div class="seats" style="left:380px; top:122px">
				{#each { length: 3 } as _, i (i)}
					<span class="seatCg" class:held={i < p.counterGuests} title="Counter Guest"></span>
				{/each}
				<span class="cgLabel">Counter Guests {p.counterGuests}</span>
			</div>

			{#snippet storageBody()}
				<span class="line">keeps {up('storage') ? 5 : 2} Beer</span>
				<span class="line"><Chip kind="beer" n={p.storedBeer} size={20} /> stored</span>
				{#if p.drawn[0] > 0}<span class="drawn">
						{p.drawn[0]} Barback{p.drawn[0] > 1 ? 's' : ''}
					</span>{/if}
			{/snippet}
			{@render tile('storage', 604, 0, 120, 215, 'stone', 'Beer Storage', null, storageBody)}

			{#snippet dishBody()}
				<span class="line">+1 pip per card</span>
				<span class="drawn">{p.dishCap} step{p.dishCap === 1 ? '' : 's'} this turn</span>
			{/snippet}
			{@render tile('dishwasher', 0, 285, 117, 167, 'stone', 'Dishwasher', null, dishBody)}

			{#snippet safeBody()}
				<span class="line">keeps {up('safe') ? 5 : 2} Thalers</span>
				<span class="line"><Chip kind="thaler" n={p.storedThalers} size={20} /> stored</span>
			{/snippet}
			{@render tile('safe', 119, 285, 128, 167, 'stone', 'Safe', null, safeBody)}

			{#snippet barBody()}
				<span class="line">a Noble for every tile flipped</span>
			{/snippet}
			{@render tile(null, 252, 290, 215, 150, 'bar', 'Bartender', null, barBody)}

			{#snippet barrelBody()}
				<span class="line">
					<Chip kind="beer" n={up('barrel') ? 2 : 1} size={22} /> for any die
				</span>
				<span class="dice">{@render dice({ type: 'barrel' }, 32)}</span>
			{/snippet}
			{@render tile(
				'barrel',
				487,
				290,
				110,
				150,
				'stone',
				'Barrel',
				{ type: 'barrel' },
				barrelBody
			)}

			{#snippet brewBody()}
				<span class="line">
					1s and 6s: <Chip kind="beer" n={up('brewer') ? 2 : 1} size={20} /> + a Beer per Brewer drawn
				</span>
				{#if p.drawn[4] > 0}<span class="drawn">
						{p.drawn[4]} Brewer{p.drawn[4] > 1 ? 's' : ''} drawn
					</span>{/if}
				<span class="dice">{@render dice({ type: 'brewer' }, 30)}</span>
			{/snippet}
			{@render tile('brewer', 604, 225, 120, 227, 'water', 'Brewer', { type: 'brewer' }, brewBody)}
		</div>
	</div>
</div>

<style>
	.board {
		display: flex;
		flex-direction: column;
		gap: 0.6rem;
		min-width: 0;
		color: var(--tp-paper);
	}
	.tables {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		justify-content: center;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.slot {
		position: relative;
	}
	.on {
		position: absolute;
		inset: 22% 0 22% 0;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 0.1rem;
		pointer-events: none;
	}
	.on :global(.tap) {
		pointer-events: auto;
	}
	.free {
		display: grid;
		place-items: center;
		align-content: center;
		gap: 0.25rem;
		box-sizing: border-box;
		border: 2px dashed rgb(246 236 214 / 0.35);
		border-radius: 0.5rem;
		background: rgb(246 236 214 / 0.06);
		padding: 0.25rem;
		font-size: 0.75rem;
		text-align: center;
		color: var(--tp-paper);
	}
	.art {
		position: relative;
		overflow: hidden;
	}
	/* the tavern is a painted picture (art/taproom); the tiles are only the spaces on it */
	.canvas {
		position: absolute;
		left: 0;
		top: 0;
		transform-origin: 0 0;
		background: url('/art/taproom/board.png') 0 0 / 724px 452px no-repeat;
		image-rendering: pixelated;
	}
	.tile {
		position: absolute;
		box-sizing: border-box;
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 0.2rem;
		overflow: hidden;
		padding: 0.3rem 0.4rem;
		color: var(--tp-paper);
		font-size: 0.8rem;
	}
	.flipped {
		box-shadow: inset 0 0 0 2px var(--tp-gold);
	}
	.tname,
	.line {
		border-radius: 0.3rem;
		background: rgb(20 13 10 / 0.82);
		padding: 0.05rem 0.35rem;
	}
	.tname {
		font-weight: 700;
		font-size: 0.8rem;
		line-height: 1.1;
		max-width: calc(100% - 26px);
		color: var(--tp-paper);
	}
	.cost {
		position: absolute;
		top: 0.2rem;
		right: 0.25rem;
	}
	.flipped-mark {
		position: absolute;
		right: 0.25rem;
		bottom: 0.25rem;
	}
	.flipped-mark {
		border-radius: 999px;
		background: var(--tp-gold);
		padding: 0 0.4rem;
		font-size: 0.65rem;
		font-weight: 700;
		color: var(--tp-ink);
	}
	.body {
		display: flex;
		flex: 1;
		flex-direction: column;
		gap: 0.2rem;
		min-height: 0;
	}
	.line {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.2rem;
		line-height: 1.15;
		color: var(--tp-paper);
	}
	.drawn {
		align-self: flex-start;
		border-radius: 999px;
		background: rgb(0 0 0 / 0.45);
		padding: 0 0.4rem;
		font-size: 0.7rem;
		font-weight: 600;
	}
	.dice {
		display: flex;
		flex-wrap: wrap;
		gap: 0.15rem;
		margin-top: auto;
		position: relative;
		z-index: 2;
	}
	.drop {
		position: absolute;
		inset: 0;
		z-index: 1;
		cursor: pointer;
		border: 0;
		border-radius: inherit;
		background: transparent;
		box-shadow: inset 0 0 0 3px var(--accent);
		animation: glow 1.4s ease-in-out infinite;
	}
	.drop.round {
		border-radius: 0.5rem;
	}
	/* collecting is quiet: no glow, just a target as big as the space */
	.drop.take {
		animation: none;
		box-shadow: none;
	}
	.drop.take:hover {
		box-shadow: inset 0 0 0 2px var(--tp-gold);
	}
	@keyframes glow {
		50% {
			background: color-mix(in srgb, var(--accent) 22%, transparent);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.drop {
			animation: none;
		}
	}
	.seats {
		position: absolute;
		display: flex;
		flex-wrap: wrap;
		align-items: flex-start;
		gap: 2px;
		width: 120px;
	}
	/* a stool and its pawn are in the picture: a spent Counter Guest is dimmed, a held one ringed */
	.seatCg {
		width: 36px;
		height: 68px;
		border-radius: 0.3rem;
		background: rgb(14 10 12 / 0.6);
	}
	.seatCg.held {
		background: none;
		box-shadow: inset 0 0 0 2px var(--tp-gold);
	}
	.cgLabel {
		flex-basis: 100%;
		border-radius: 0.3rem;
		background: rgb(20 13 10 / 0.82);
		padding: 0.05rem 0.35rem;
		font-size: 0.75rem;
		color: var(--tp-paper);
	}
</style>
