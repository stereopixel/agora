<!--
	One seat's tavern (M16): unified architectural floorplan matching the physical board —
	Deck + 4 Dining Hall tables flush along the north wall, warm oak Serving Hall & Bar Counter
	in front (Server on the left wood floor; Cashbox, Monk, and 3 Bar Stools along the counter),
	flagstone Stone Kitchen in the back (Dishwasher, Safe with 0..2/5 track, wide Bartender behind
	the bar, Barrel), and right-hand Cellar & Brew wing (Beer Storage with 0..2/5 track above
	Brewer). Compact framed tiles with painted art vignettes let `tavern-board.webp` shine through.
-->
<script lang="ts">
	import { MediaQuery } from 'svelte/reactivity';
	import {
		TILE_NAME,
		sameSpace,
		type Die as DieT,
		type PublicView,
		type Space,
		type Tile
	} from '#lib/engine/taproom.js';
	import CardFace from './CardFace.svelte';
	import Chip from './Chip.svelte';
	import DieView from './Die.svelte';
	import { seatedOf, tileOf } from './data.js';
	import { paint } from './paint.js';
	import { canPlace, diceAt, ofType, spacesFor, upgradable } from './plan.js';
	import { flipCost, type Planner } from './planner.svelte.js';

	interface Props {
		pub: PublicView;
		/** The tavern shown. */
		seat: number;
		me: number;
		plan: Planner;
	}
	let { pub, seat, me, plan }: Props = $props();

	const p = $derived(pub.players[seat]);
	const yours = $derived(seat === me);
	const legal = $derived(yours ? plan.legal : []);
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
	const up = (t: Tile) => p.upgraded[TILES.indexOf(t)];
	const slots = $derived(p.tables);

	const dropsOn = (space: Space) =>
		yours && plan.selected !== null && canPlace(legal, plan.selected, space);
	const hot = $derived(plan.selected === null ? [] : spacesFor(legal, plan.selected));
	const isHot = (s: Space) => hot.some((h) => sameSpace(h, s));

	const selectedDie = $derived(
		yours && plan.selected !== null ? (p.dice.find((d) => d.id === plan.selected) ?? null) : null
	);
	const boostHint = (space: Space) =>
		selectedDie ? plan.boostNeeded(space, selectedDie.value) : 0;

	const upgradableTiles = $derived(yours ? upgradable(legal) : []);
	const canFlipTile = (t: Tile) =>
		yours && upgradableTiles.includes(t) && (plan.mode === 'upgrade' || plan.canDirectTap);
	const glowFlip = (t: Tile) => yours && plan.mode === 'upgrade' && upgradableTiles.includes(t);
	const deniable = $derived(yours ? ofType(legal, 'deny').map((a) => a.table) : []);

	function discountInfo(t: Tile): { base: number; now: number; cards: number } {
		const def = tileOf(t);
		if (!def.discount) return { base: def.cost, now: def.cost, cards: 0 };
		const kindIdx = ['barback', 'dishwasher', 'server', 'table', 'brewer'].indexOf(
			def.discount.kind
		);
		const cards = kindIdx >= 0 ? p.drawn[kindIdx] : 0;
		return { base: def.cost, now: flipCost(t, cards), cards };
	}

	const takeable = (space: Space) => (yours && plan.myMove ? diceAt(p, space)[0] : undefined);
	const takeLabel = (what: string) =>
		`${pub.phase === 'plan' ? 'Take back' : 'Collect'} the die on ${what}`;
	const tableSpace = (index: number): Space => ({ type: 'table', index });
	const boostFor = (d: DieT, index: number) => {
		const t = slots[index];
		const s = t ? seatedOf(t.face) : null;
		return s && d.value < s.die ? s.die - d.value : 0;
	};
	const tableDiscount = $derived(discountInfo('tables'));
	const wide = new MediaQuery('(min-width: 1600px)');
	const ultraWide = new MediaQuery('(min-width: 2100px)');
	const cardW = $derived(ultraWide.current ? 118 : wide.current ? 96 : 84);
	const dieTable = $derived(ultraWide.current ? 44 : wide.current ? 38 : 34);
	const dieTile = $derived(ultraWide.current ? 40 : wide.current ? 34 : 30);
	const dieSmall = $derived(ultraWide.current ? 38 : wide.current ? 32 : 28);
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

{#snippet trackPips(cap: number, val: number, tone: 'gold' | 'beer')}
	<span class="storage-track" class:beer={tone === 'beer'} aria-label="{val} of {cap} stored">
		{#each { length: cap + 1 } as _, n (n)}
			<span class="pip num" class:at={n === val}>{n}</span>
		{/each}
	</span>
{/snippet}

{#snippet tile(
	area: string,
	t: Tile | null,
	label: string,
	space: Space | null,
	limit: '1x' | '…' | null,
	body: import('svelte').Snippet
)}
	{@const flipped = t !== null && up(t)}
	{@const flipOk = t !== null && canFlipTile(t)}
	{@const flipGlow = t !== null && glowFlip(t)}
	{@const disc = t !== null ? discountInfo(t) : null}
	{@const hasTake = space !== null && !!takeable(space)}
	{@const hasDrop = space !== null && dropsOn(space)}
	{@const needBoost = hasDrop && space ? boostHint(space) : 0}
	{@const tileArt = paint.tile(t ?? 'bartender', flipped)}
	<div
		class="tile area-{area}"
		class:flipped
		class:hot={space !== null && isHot(space)}
		class:flip={flipGlow}
		class:can-flip={flipOk && !hasTake && !hasDrop}
		data-fx-tile={t ?? 'bartender'}
		data-tut={yours ? `tile:${t ?? 'bartender'}` : undefined}
		style={tileArt ? `--tile-art: url('${tileArt}')` : undefined}
	>
		<div class="tile-head">
			<span class="tname">{label}</span>
			{#if t !== null && !flipped && disc}
				{#if flipOk}
					<button
						type="button"
						class="cost-btn"
						aria-label="Flip the {TILE_NAME[t]} for {disc.now} Thalers"
						title="Flip for {disc.now} Thalers (+1 Noble)"
						onclick={() => plan.tapTile(t)}
					>
						{#if disc.now < disc.base}
							<span class="strike num">{disc.base}</span>
						{/if}
						<Chip kind="thaler" n={disc.now} size={22} />
					</button>
				{:else}
					<span class="cost-badge" title="Flip for {disc.now} Thalers (+1 Noble)">
						{#if disc.now < disc.base}
							<span class="strike num">{disc.base}</span>
						{/if}
						<Chip kind="thaler" n={disc.now} size={20} />
					</span>
				{/if}
			{:else if t !== null}
				<span class="flipped-mark" title="Upgraded">★</span>
			{/if}
		</div>

		<div class="body">{@render body()}</div>

		{#if needBoost > 0}
			<span class="boost-pill num">+{needBoost} Dishw.</span>
		{/if}

		{#if space && hasDrop}
			<button
				type="button"
				class="drop"
				aria-label="Put the die on the {label}"
				onclick={() => plan.tapSpace(space)}
			></button>
		{:else if space && hasTake}
			<button
				type="button"
				class="drop take"
				aria-label={takeLabel(`the ${label}`)}
				onclick={() => plan.tapPlaced(takeable(space)!)}
			></button>
		{:else if flipOk && t !== null}
			<button
				type="button"
				class="drop"
				class:quiet-flip={!flipGlow}
				aria-label="Flip the {TILE_NAME[t]}"
				onclick={() => plan.tapTile(t)}
			></button>
		{/if}
	</div>
{/snippet}

<div
	class="board"
	data-board-seat={seat}
	data-tut={yours ? 'tavern-board' : undefined}
	style="--card-w: {cardW}px"
>
	<!-- Top: Deck + Dining Hall Tables flush along the tavern's north wall -->
	<div class="dining-hall">
		<div
			class="deck-slot"
			data-tut={yours ? 'deck-slot' : undefined}
			title="Draw deck: {p.deck} cards · Discard: {p.discard}"
		>
			<CardFace back width={cardW} note={String(p.deck)} />
		</div>
		<ul class="tables" data-tut={yours ? 'tables-row' : undefined} aria-label="Tables">
			{#if !up('tables')}
				{@const canFlipTable = canFlipTile('tables')}
				<li
					class="slot locked"
					class:flip={glowFlip('tables')}
					data-fx-tile="tables"
					data-tut={yours ? 'tile:tables' : undefined}
				>
					<span class="free locked-box">
						<span class="cost-row">
							{#if tableDiscount.now < tableDiscount.base}
								<span class="strike num">{tableDiscount.base}</span>
							{/if}
							<Chip kind="thaler" n={tableDiscount.now} size={22} />
						</span>
						<span class="free-title">4th table</span>
						<span class="free-sub">+1 Noble</span>
					</span>
					{#if canFlipTable}
						<button
							type="button"
							class="drop round"
							class:quiet-flip={!glowFlip('tables')}
							aria-label="Flip the Tables"
							onclick={() => plan.tapTile('tables')}
						></button>
					{/if}
				</li>
			{/if}
			{#each slots as t, i (i)}
				{@const sp = tableSpace(i)}
				{@const drop = yours && dropsOn(sp)}
				{@const needBoost = drop ? boostHint(sp) : 0}
				<li
					class="slot"
					class:hot={isHot(sp)}
					data-fx-table={i}
					data-tut={yours ? `table:${i}` : undefined}
				>
					{#if t}
						<CardFace face={t.face} count={t.count} width={cardW} glow={deniable.includes(i)}>
							<span class="on">
								{@render dice(sp, dieTable, (d) => boostFor(d, i))}
							</span>
						</CardFace>
					{:else}
						<span class="free">
							<span class="free-title">Free table</span>
						</span>
					{/if}
					{#if needBoost > 0}
						<span class="boost-pill num">+{needBoost}</span>
					{/if}
					{#if drop}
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
		</ul>
	</div>

	<!-- Architectural Tavern Interior over painted `tavern-board.webp` -->
	<div class="tavern-plan">
		<!-- Front: Serving Hall (left wood floor) + Bar Counter (Cashbox, Monk, 3 Bar Stools) -->
		<div class="serving-zone" aria-label="Serving area and bar">
			{#snippet serverBody()}
				<p class="rule-line">
					{#if up('server')}<b class="num">+1</b> perm ·
					{/if}<b class="num">+1</b> die/card
				</p>
				{#if p.drawn[2] > 0}
					<span class="pill num">{p.drawn[2]} drawn</span>
				{/if}
			{/snippet}
			{@render tile('server', 'server', 'Server', null, null, serverBody)}

			{#snippet cashBody()}
				<p class="rule-line">
					<span class="limit num" title="One die per turn">1x</span>
					Any → <Chip kind="thaler" n={up('cashbox') ? 3 : 1} size={20} />
				</p>
				<span class="dice">{@render dice({ type: 'cashbox' }, dieTile)}</span>
			{/snippet}
			{@render tile('cashbox', 'cashbox', 'Cashbox', { type: 'cashbox' }, null, cashBody)}

			{#snippet monkBody()}
				<p class="rule-line">
					<span class="limit num" title="Any number of dice">…</span>
					<b class="num">5</b> → <b class="num">+{up('monk') ? 2 : 1}</b> step{up('monk')
						? 's'
						: ''}
				</p>
				<span class="dice">{@render dice({ type: 'monk' }, dieSmall)}</span>
			{/snippet}
			{@render tile('monk', 'monk', 'Monk', { type: 'monk' }, null, monkBody)}

			<div
				class="tile counter-tile"
				data-fx-tile="counter"
				data-tut={yours ? 'tile:counter' : undefined}
			>
				<div class="tile-head">
					<span class="tname">Stools</span>
					<span class="pill num">{p.counterGuests}/3</span>
				</div>
				<div class="stools" aria-label="Counter Guests: {p.counterGuests} of 3">
					{#each { length: 3 } as _, i (i)}
						<span class="stool" class:held={i < p.counterGuests}>
							<img class="cg-img" src={paint.counterGuest()} alt="" />
						</span>
					{/each}
				</div>
			</div>
		</div>

		<!-- Back: Stone-floored Kitchen (Dishwasher, Safe, wide Bartender behind bar, Barrel) -->
		<div class="kitchen-zone" aria-label="Kitchen and back of house">
			{#snippet dishBody()}
				<p class="rule-line"><b class="num">+1</b> pip (max 6)</p>
				<span class="pill num">
					{#if yours}
						{plan.remainingBoosts}/{p.dishCap} left
					{:else}
						{p.dishCap} step{p.dishCap === 1 ? '' : 's'}
					{/if}
				</span>
			{/snippet}
			{@render tile('dishwasher', 'dishwasher', 'Dishwasher', null, null, dishBody)}

			{#snippet safeBody()}
				{@render trackPips(up('safe') ? 5 : 2, p.storedThalers, 'gold')}
			{/snippet}
			{@render tile('safe', 'safe', 'Safe', null, null, safeBody)}

			{#snippet barBody()}
				<p class="rule-line">Flip → <b class="num">10</b> VP Noble</p>
				{#if p.drawn[3] > 0}
					<span class="pill num">+{p.drawn[3]} Table{p.drawn[3] > 1 ? 's' : ''}</span>
				{/if}
			{/snippet}
			{@render tile('bartender', null, 'Bartender', null, null, barBody)}

			{#snippet barrelBody()}
				<p class="rule-line">
					<span class="limit num" title="One die per turn">1x</span>
					Any → <Chip kind="beer" n={up('barrel') ? 2 : 1} size={20} />
				</p>
				<span class="dice">{@render dice({ type: 'barrel' }, dieTile)}</span>
			{/snippet}
			{@render tile('barrel', 'barrel', 'Barrel', { type: 'barrel' }, null, barrelBody)}
		</div>

		<!-- Right Wing: Stone Cellar (Beer Storage) above Brew Cellar (Brewer) -->
		<div class="cellar-zone" aria-label="Cellar and brewery">
			{#snippet storageBody()}
				{@render trackPips(up('storage') ? 5 : 2, p.storedBeer, 'beer')}
				{#if p.drawn[0] > 0}
					<span class="pill num">+{p.drawn[0]} Barback{p.drawn[0] > 1 ? 's' : ''}</span>
				{/if}
			{/snippet}
			{@render tile('storage', 'storage', 'Beer Storage', null, null, storageBody)}

			{#snippet brewBody()}
				<p class="rule-line">
					<span class="limit num" title="Any number of dice">…</span>
					<b class="num">1/6</b> →
					<Chip kind="beer" n={(up('brewer') ? 2 : 1) + p.drawn[4]} size={20} />
				</p>
				{#if p.drawn[4] > 0}
					<span class="pill num">+{p.drawn[4]} Brewer{p.drawn[4] > 1 ? 's' : ''}</span>
				{/if}
				<span class="dice">{@render dice({ type: 'brewer' }, dieSmall)}</span>
			{/snippet}
			{@render tile('brewer', 'brewer', 'Brewer', { type: 'brewer' }, null, brewBody)}
		</div>
	</div>
</div>

<style>
	.board {
		display: flex;
		flex-direction: column;
		gap: 0;
		height: 100%;
		min-width: 0;
		color: var(--on-plate);
		border-radius: 0.85rem;
		overflow: hidden;
		border: 2px solid #59391d;
		box-shadow: 0 8px 24px rgb(0 0 0 / 0.4);
	}
	.dining-hall {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 0.6rem 0.9rem;
		padding: 0.65rem 0.9rem;
		border-bottom: 2px solid #4d3017;
		background:
			linear-gradient(180deg, rgb(20 12 7 / 0.42), rgb(20 12 7 / 0.16)),
			url('/art/taproom/storybook/floor.webp') center / 260px repeat;
	}
	.deck-slot {
		flex: none;
		padding-right: 0.7rem;
		border-right: 1px solid rgb(255 255 255 / 0.16);
	}
	.tables {
		display: flex;
		flex-wrap: wrap;
		gap: 0.6rem;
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
		inset: 20% 0 20% 0;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 0.15rem;
		pointer-events: none;
	}
	.free {
		display: grid;
		place-items: center;
		align-content: center;
		gap: 0.15rem;
		box-sizing: border-box;
		width: var(--card-w, 84px);
		height: calc(var(--card-w, 84px) * 1.5);
		border: 1px solid var(--plate-line);
		border-radius: 0.5rem;
		background:
			linear-gradient(180deg, rgb(18 11 7 / 0.35), rgb(18 11 7 / 0.55)),
			url('/art/taproom/storybook/table-empty.webp') center / cover no-repeat;
		padding: 0.3rem;
		text-align: center;
		color: var(--tp-paper);
		text-shadow: 0 1px 3px rgb(0 0 0 / 0.85);
	}
	.locked-box {
		filter: saturate(0.75);
	}
	.free-title {
		font-size: 0.78rem;
		font-weight: 700;
		line-height: 1.15;
	}
	.free-sub {
		font-size: 0.7rem;
		color: var(--tp-paper);
		opacity: 0.9;
	}
	.cost-row {
		display: inline-flex;
		align-items: center;
		gap: 0.18rem;
	}

	/* Architectural Tavern Floorplan over painted `tavern-board.webp` */
	.tavern-plan {
		flex: 1;
		display: grid;
		grid-template-columns: minmax(0, 3.05fr) minmax(9.5rem, 1fr);
		grid-template-rows: 1fr 1fr;
		grid-template-areas:
			'serving cellar'
			'kitchen cellar';
		gap: 1.5rem 1.45rem;
		padding: 2.25rem 1.15rem 1.15rem;
		background:
			linear-gradient(180deg, rgb(18 11 7 / 0.04), rgb(18 11 7 / 0.14)),
			url('/art/taproom/storybook/tavern-board.webp') center / 100% 100% no-repeat;
	}
	.serving-zone {
		grid-area: serving;
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 0.65rem;
		align-items: stretch;
	}
	.kitchen-zone {
		grid-area: kitchen;
		display: grid;
		grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.95fr) minmax(0, 1.25fr) minmax(0, 1fr);
		gap: 0.65rem;
		align-items: stretch;
	}
	.cellar-zone {
		grid-area: cellar;
		display: grid;
		grid-template-rows: 1fr 1fr;
		gap: 1.5rem;
		align-items: stretch;
	}

	@media (min-width: 1280px) {
		.tile {
			padding: 0.5rem 0.55rem;
			gap: 0.3rem;
			min-height: 6.2rem;
		}
		.tname {
			font-size: 0.84rem;
		}
		.rule-line {
			font-size: 0.8rem;
		}
		.pip {
			width: 1.5rem;
			height: 1.5rem;
			font-size: 0.76rem;
		}
		.stool {
			width: 2.1rem;
			height: 2.7rem;
		}
		.cg-img {
			height: 2.35rem;
		}
	}

	@media (min-width: 2000px) {
		.tavern-plan {
			gap: 2.2rem 2rem;
			padding: 3.1rem 1.75rem 1.75rem;
		}
		.serving-zone,
		.kitchen-zone {
			gap: 1rem;
		}
		.cellar-zone {
			gap: 2.2rem;
		}
		.tile {
			padding: 0.8rem 0.85rem;
			gap: 0.5rem;
			min-height: 10.5rem;
		}
		.tname {
			font-size: 1rem;
		}
		.rule-line {
			font-size: 0.95rem;
		}
		.pill {
			font-size: 0.82rem;
			padding: 0.1rem 0.55rem;
		}
		.pip {
			width: 2rem;
			height: 2rem;
			font-size: 0.9rem;
		}
		.stool {
			width: 2.8rem;
			height: 3.6rem;
		}
		.cg-img {
			height: 3.2rem;
		}
	}

	@media (max-width: 760px) {
		.tavern-plan {
			grid-template-columns: 1fr;
			grid-template-areas:
				'serving'
				'kitchen'
				'cellar';
			gap: 0.75rem;
			padding: 0.85rem 0.65rem;
		}
		.serving-zone,
		.kitchen-zone,
		.cellar-zone {
			grid-template-columns: repeat(2, minmax(0, 1fr));
			grid-template-rows: auto;
			gap: 0.45rem;
		}
	}

	/* Framed storybook tabletop tiles showing their painted art over `tavern-board.webp` */
	.tile {
		position: relative;
		display: flex;
		flex-direction: column;
		gap: 0.28rem;
		min-height: 5.5rem;
		padding: 0.45rem 0.5rem;
		border-radius: 0.6rem;
		border: 1.5px solid rgb(214 176 106 / 0.42);
		background:
			linear-gradient(
				180deg,
				rgb(18 11 7 / 0.86) 0%,
				rgb(18 11 7 / 0.52) 38%,
				rgb(18 11 7 / 0.28) 68%,
				rgb(18 11 7 / 0.62) 100%
			),
			var(--tile-art, none) center / cover no-repeat,
			rgb(22 14 9 / 0.78);
		color: var(--tp-paper);
		box-shadow: 0 4px 12px rgb(0 0 0 / 0.42);
		text-shadow: 0 1px 3px rgb(0 0 0 / 0.85);
	}
	.tile.flipped {
		border-color: var(--tp-gold);
		box-shadow:
			inset 0 0 0 1px var(--tp-gold),
			0 4px 12px rgb(0 0 0 / 0.45);
	}
	.tile.can-flip:hover {
		border-color: var(--on-plate-hot);
	}
	.tile-head {
		display: flex;
		align-items: center;
		gap: 0.25rem;
		min-width: 0;
	}
	.tname {
		font-size: 0.8rem;
		font-weight: 800;
		line-height: 1.1;
		color: var(--tp-paper);
		margin-right: auto;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.limit {
		border-radius: 0.25rem;
		background: rgb(255 255 255 / 0.14);
		padding: 0.02rem 0.26rem;
		font-size: 0.68rem;
		font-weight: 700;
		color: var(--tp-paper);
	}
	.cost-btn,
	.cost-badge {
		position: relative;
		z-index: 3;
		display: inline-flex;
		align-items: center;
		gap: 0.12rem;
		flex: none;
	}
	.cost-btn {
		border: 0;
		background: none;
		padding: 0;
		cursor: pointer;
		border-radius: 999px;
	}
	.cost-btn:focus-visible {
		outline: 2px solid var(--on-plate-hot);
		outline-offset: 2px;
	}
	.strike {
		font-size: 0.72rem;
		text-decoration: line-through;
		color: var(--tp-paper);
		opacity: 0.8;
	}
	.flipped-mark {
		border-radius: 999px;
		background: var(--tp-gold);
		padding: 0 0.32rem;
		font-size: 0.7rem;
		font-weight: 800;
		color: var(--tp-ink);
	}
	.body {
		display: flex;
		flex: 1;
		flex-direction: column;
		gap: 0.22rem;
		min-height: 0;
	}
	.rule-line {
		margin: 0;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.2rem;
		font-size: 0.78rem;
		line-height: 1.15;
		color: #e6dcc4;
	}
	.rule-line b {
		color: var(--tp-paper);
	}
	.pill {
		align-self: flex-start;
		border-radius: 999px;
		background: rgb(255 255 255 / 0.1);
		border: 1px solid rgb(255 255 255 / 0.18);
		padding: 0.02rem 0.38rem;
		font-size: 0.7rem;
		font-weight: 650;
		color: var(--tp-paper);
	}
	.dice {
		display: flex;
		flex-wrap: wrap;
		gap: 0.2rem;
		margin-top: auto;
		position: relative;
		z-index: 2;
	}

	/* Visual Safe / Beer Storage tracks (0..2 or 0..5) */
	.storage-track {
		display: flex;
		flex-wrap: wrap;
		gap: 0.2rem;
		align-items: center;
	}
	.pip {
		display: grid;
		place-items: center;
		width: 1.35rem;
		height: 1.35rem;
		border-radius: 999px;
		border: 1px solid rgb(255 255 255 / 0.2);
		background: rgb(255 255 255 / 0.06);
		font-size: 0.72rem;
		font-weight: 700;
		color: #cbbda2;
	}
	.pip.at {
		border-color: var(--tp-gold);
		background: var(--tp-gold);
		color: var(--tp-ink);
		box-shadow: 0 0 0 2px rgb(232 184 74 / 0.32);
	}
	.storage-track.beer .pip.at {
		border-color: #6ab7ff;
		background: #6ab7ff;
		color: #0e1c2b;
		box-shadow: 0 0 0 2px rgb(106 183 255 / 0.32);
	}

	.stools {
		display: flex;
		gap: 0.25rem;
		margin-top: auto;
	}
	.stool {
		display: grid;
		place-items: center;
		width: 1.85rem;
		height: 2.35rem;
		border-radius: 0.35rem;
		border: 1px dashed rgb(255 255 255 / 0.22);
		background: rgb(0 0 0 / 0.28);
		overflow: hidden;
	}
	.cg-img {
		height: 2.05rem;
		width: auto;
		opacity: 0.25;
		filter: grayscale(1);
	}
	.stool.held {
		border-style: solid;
		border-color: var(--tp-gold);
		background: color-mix(in srgb, var(--tp-gold) 22%, rgb(0 0 0 / 0.4));
	}
	.stool.held .cg-img {
		opacity: 1;
		filter: none;
	}
	.boost-pill {
		position: absolute;
		right: 0.3rem;
		bottom: 0.3rem;
		z-index: 3;
		border-radius: 999px;
		background: var(--on-plate-hot);
		color: var(--tp-ink);
		padding: 0.04rem 0.35rem;
		font-size: 0.72rem;
		font-weight: 700;
		pointer-events: none;
	}
	.drop {
		position: absolute;
		inset: 0;
		z-index: 1;
		cursor: pointer;
		border: 0;
		border-radius: inherit;
		background: transparent;
		box-shadow: inset 0 0 0 3px var(--on-plate-hot);
		animation: glow 1.4s ease-in-out infinite;
	}
	.drop.round {
		border-radius: 0.5rem;
	}
	.drop.take,
	.drop.quiet-flip {
		animation: none;
		box-shadow: none;
	}
	.drop.take:hover,
	.drop.quiet-flip:hover {
		box-shadow: inset 0 0 0 2px var(--on-plate-hot);
	}
	@keyframes glow {
		50% {
			background: color-mix(in srgb, var(--on-plate-hot) 18%, transparent);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.drop {
			animation: none;
		}
	}
</style>
