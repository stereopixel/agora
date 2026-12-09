<!--
	One glade: a clearing ringed in its suit's colour, the warriors there (a figure per faction in
	its seat's colour, with how many), its building slots, its tokens, its suit and number, and a
	flag in the colour of whoever rules it (RULES.md R2.5). Drawing only: taps are `Taps.svelte`'s.
-->
<script lang="ts">
	import { SHAPES } from '#lib/design/SeatMark.svelte';
	import type { Faction, Plot, PublicView } from '#lib/engine/briarwood.js';
	import { prefs } from '#lib/prefs.svelte.js';
	import SuitGlyph from '../SuitGlyph.svelte';
	import { OWNER, R, WARRIOR_FACTIONS, slotsOf } from '../board.logic.js';
	import { BOARDS, buildKind, pieceSuit, type Board as Map } from '../data.js';
	import PixelSprite from '#lib/games/PixelSprite.svelte';
	import Piece from './Piece.svelte';
	import { ART } from '../px.js';
	import { PX_UNIT, pxGladeLayout, pxPlaque } from './px.js';

	let {
		pub,
		board,
		index,
		secret = null,
		suitMark = false
	}: {
		pub: PublicView;
		board: Map;
		index: number;
		/** The map's suits are dealt each game: the table draws the suit ring and plaque. */
		suitMark?: boolean;
		/** What the plot here is, for the Corvids alone, who know their face-down plots. */
		secret?: Plot | null;
	} = $props();
	/** The Burrow is the glade after the map's (UW0.3). */
	const burrow = $derived(
		index >= pub.glades.length - 1 && pub.glades.length > BOARDS[pub.board].glades.length
	);
	const PLOT_LETTER: Record<Plot, string> = { bomb: 'B', snare: 'S', extortion: 'E', raid: 'R' };

	const at = $derived(board.glades[index]);
	const g = $derived(pub.glades[index]);
	const seatOf = (f: Faction) =>
		Math.max(
			0,
			pub.players.findIndex((p) => p.faction === f)
		) % 8;
	const warriors = $derived(
		WARRIOR_FACTIONS.map((f, k) => ({ f, n: g.warriors[k] })).filter((w) => w.n > 0)
	);
	const slots = $derived(slotsOf(pub, board, index));
	/** The clearing, its suit and slot pads are painted (M16): feet on the pads, warriors in front. */
	const pl = $derived(
		pxGladeLayout({ warriors: warriors.length, slots: slots.length, tokens: g.tokens })
	);
	const FIGURE: Record<string, string> = {
		marquise: 'warrior-cat',
		eyrie: 'warrior-eagle',
		alliance: 'warrior-hedgehog',
		cult: 'warrior-lizard',
		company: 'warrior-otter',
		corvid: 'warrior-crow',
		duchy: 'warrior-mole'
	};
	const TOKEN_OWNER = {
		timber: 'marquise',
		dam: 'marquise',
		unrest: 'alliance',
		trade: 'company',
		tunnel: 'duchy',
		plot: 'corvid'
	} as const;
</script>

<g transform="translate({at.x} {at.y})" aria-hidden="true">
	<!-- where effects land, and how big an art pixel is here (docs/fx.md) -->
	<circle r={R} fill="none" data-fx-glade={index} data-fx-art={(2 * R) / PX_UNIT} />
	{#if burrow}
		<!-- the Burrow, dug out under the map -->
		<PixelSprite art={ART} id="burrow" at={{ x: 0, y: (ART.get('burrow')!.h * PX_UNIT) / 2 }} />
	{:else if suitMark && g.suit}
		{@const plaque = pxPlaque(g.suit)}
		<!-- the dealt suit: a ring the colour the painter gives it, dark-edged, and its plaque -->
		<circle
			r={R - 2.5 * PX_UNIT}
			fill="none"
			stroke="black"
			stroke-opacity="0.45"
			stroke-width={7 * PX_UNIT}
		/>
		<circle
			r={R - 2.5 * PX_UNIT}
			fill="none"
			stroke="var(--bw-ring-{g.suit})"
			stroke-width={5 * PX_UNIT}
		/>
		{#if plaque}
			<image
				href={plaque.src}
				x={plaque.x}
				y={plaque.y}
				width={plaque.w}
				height={plaque.h}
				class="pixelated"
			/>
		{/if}
	{/if}

	{#each slots as b, k (k)}
		{#if b !== null}
			{@const kind = buildKind(b)}
			{@const owner = OWNER[kind]}
			{@const f = pl.slots[k]}
			<Piece id={kind} x={f.x} y={f.y} seat={owner ? seatOf(owner) : null} />
			{#if pieceSuit(b)}
				<SuitGlyph suit={pieceSuit(b)!} x={f.x + 22} y={f.y - 12} r={10} />
			{/if}
		{/if}
	{/each}

	{#each warriors as w, k (w.f)}
		{@const p = pl.warriors[k]}
		{@const s = seatOf(w.f)}
		<Piece id={FIGURE[w.f]} x={p.x} y={p.y} seat={s} />
		<g transform="translate({p.x + 22} {p.y - 56})">
			<circle r="19" fill="var(--seat-{s})" stroke="var(--piece-rim, white)" stroke-width="3.5" />
			<text y="10" text-anchor="middle" class="count" fill="var(--on-seat-{s})">{w.n}</text>
		</g>
		{#if prefs.seatShapes}
			<g
				transform="translate({p.x + 16} {p.y - 18}) scale(1.2)"
				fill="var(--seat-{s})"
				stroke="white"
				stroke-width="1"
			>
				{@html SHAPES[s]}
			</g>
		{/if}
	{/each}

	{#each pl.tokens as t (t.token)}
		{@const tp = t.at}
		<Piece
			id={t.token}
			x={tp.x}
			y={tp.y}
			seat={t.token === 'timber' ? null : seatOf(TOKEN_OWNER[t.token])}
		/>
		{#if t.token === 'plot' && (g.plot || secret)}
			<!-- face up for all, or known to its owner alone (then drawn fainter) -->
			<text
				x={tp.x}
				y={tp.y - 6}
				text-anchor="middle"
				class="count small"
				fill="white"
				opacity={g.plot ? 1 : 0.7}
			>
				{PLOT_LETTER[(g.plot ?? secret)!]}
			</text>
		{/if}
		{#if t.n > 1 || t.token === 'timber'}
			<g transform="translate({tp.x + 21} {tp.y - 6})">
				<circle r="13" fill="var(--bw-timber)" stroke="white" stroke-width="2.5" />
				<text y="7" text-anchor="middle" class="count small" fill="white">{t.n}</text>
			</g>
		{/if}
	{/each}

	{#if board.pass === index}
		<!-- the Pass: its ruler scores at the end of their turn -->
		<Piece id="tower" x={-R * 0.74} y={R * 0.5 + 26} />
	{/if}
	{#if pub.ferry === index}
		<!-- the Ferry: a move from here may cross the lake -->
		<Piece id="ferry" x={-R * 0.74} y={R * 0.5 + 16} />
	{/if}
	{#if g.ruler && pub.players.some((p) => p.faction === g.ruler)}
		{@const s = seatOf(g.ruler)}
		<!-- who rules it: their flag -->
		<g transform="translate({R * 0.68} {-R * 0.6})">
			<path d="M0 22V-30" stroke="var(--bw-glade-ink)" stroke-width="5" stroke-linecap="round" />
			<path
				d="M0-30h40l-10 13 10 13H0z"
				fill="var(--seat-{s})"
				stroke="var(--piece-rim, white)"
				stroke-width="3"
				stroke-linejoin="round"
			/>
			<path d="M6-11h18l2-11-6 5-5-7-5 7-6-5z" fill="var(--on-seat-{s})" />
		</g>
	{/if}
	{#if burrow}
		<g transform="translate(0 {R - 1})">
			<rect
				x="-42"
				y="-14"
				width="84"
				height="28"
				rx="14"
				fill="var(--bw-glade)"
				stroke="var(--bw-{g.suit})"
				stroke-width="3"
			/>
			<text y="6" text-anchor="middle" class="num" fill="var(--bw-glade-ink)">Burrow</text>
		</g>
	{:else}
		<g transform="translate(0 {R - 1})">
			<circle r="14" fill="var(--bw-glade)" stroke="var(--bw-{g.suit})" stroke-width="3" />
			<text y="6" text-anchor="middle" class="num" fill="var(--bw-glade-ink)">{index + 1}</text>
		</g>
	{/if}
</g>

<style>
	.count {
		font-size: 30px;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
	}
	.count.small {
		font-size: 19px;
	}
	.num {
		font-size: 17px;
		font-weight: 700;
	}
</style>
