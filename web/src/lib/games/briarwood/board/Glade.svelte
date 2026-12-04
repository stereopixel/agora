<!--
	One glade: a clearing ringed in its suit's colour, the warriors there (a figure per faction in
	its seat's colour, with how many), its building slots, its tokens, its suit and number, and a
	flag in the colour of whoever rules it (RULES.md R2.5). Drawing only: taps are `Taps.svelte`'s.
-->
<script lang="ts">
	import { SHAPES } from '#lib/design/SeatMark.svelte';
	import type { Faction, PublicView, Suit } from '#lib/engine/briarwood.js';
	import { prefs } from '#lib/prefs.svelte.js';
	import SuitGlyph from '../SuitGlyph.svelte';
	import { ART, OWNER, R, WARRIOR_FACTIONS, slotsOf } from '../board.logic.js';
	import type { Board as Map } from '../data.js';
	import { GLYPHS } from '../mat.js';
	import Piece from './Piece.svelte';
	import { gladeLayout } from './layout.js';

	let { pub, board, index }: { pub: PublicView; board: Map; index: number } = $props();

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
	const l = $derived(
		gladeLayout({ warriors: warriors.length, slots: slots.length, tokens: g.tokens })
	);
	const FIGURE: Record<string, string> = {
		marquise: 'warrior-cat',
		eyrie: 'warrior-eagle',
		alliance: 'warrior-hedgehog'
	};
	const WATER = 'M-13 -4q6.5 -6 13 0t13 0M-13 6q6.5 -6 13 0t13 0';
</script>

<g transform="translate({at.x} {at.y})" aria-hidden="true">
	<ellipse cx="4" cy="10" rx={R + 13} ry={R + 11} fill="var(--bw-forest-2)" opacity="0.45" />
	<circle r={R + 9} fill="var(--bw-{g.suit})" />
	<Piece id={index % 2 ? 'glade-b' : 'glade-a'} x={0} y={0} tint="var(--bw-glade)" scale={1.11}>
		<circle r={R - 8} fill="var(--bw-glade)" />
	</Piece>

	{#each slots as b, k (k)}
		{@const s = l.slots[k]}
		{#if b === null}
			<ellipse
				cx={s.x}
				cy={s.y + 14}
				rx="23"
				ry="14"
				fill="var(--bw-glade-ink)"
				fill-opacity="0.08"
				stroke="var(--bw-glade-ink)"
				stroke-opacity="0.45"
				stroke-width="2.5"
				stroke-dasharray="6 5"
			/>
		{:else}
			{@const owner = OWNER[b]}
			{@const tint = owner ? `var(--seat-${seatOf(owner)})` : null}
			<Piece id={b} x={s.x} y={s.y + 27} {tint} scale={1.2}>
				<rect
					x="-20"
					y="-34"
					width="40"
					height="40"
					rx="6"
					fill={tint ?? 'var(--bw-ruin)'}
					stroke="var(--piece-rim, white)"
					stroke-width="2.5"
				/>
				<path
					d={ART[b]}
					transform="translate(-17 -31) scale(1.42)"
					fill="none"
					stroke={owner ? `var(--on-seat-${seatOf(owner)})` : 'white'}
					stroke-width="2.2"
				/>
			</Piece>
		{/if}
	{/each}

	{#each warriors as w, k (w.f)}
		{@const p = l.warriors[k]}
		{@const s = seatOf(w.f)}
		<Piece id={FIGURE[w.f]} x={p.x - 7} y={p.y + 28} tint="var(--seat-{s})" scale={1.18}>
			<circle cy="-24" r="22" fill="var(--seat-{s})" stroke="white" stroke-width="3" />
		</Piece>
		<g transform="translate({p.x + 19} {p.y + 20})">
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

	{#each l.tokens as t (t.token)}
		{@const s = seatOf(t.token === 'unrest' ? 'alliance' : 'marquise')}
		<Piece
			id={t.token}
			x={t.box.x}
			y={t.box.y + 17}
			tint={t.token === 'timber' ? null : `var(--seat-${s})`}
			scale={t.token === 'dam' ? 0.86 : 0.82}
		>
			<circle
				cy="-13"
				r="17"
				fill={t.token === 'timber' ? 'var(--bw-timber)' : `var(--seat-${s})`}
				stroke="var(--piece-rim, white)"
				stroke-width="3"
			/>
			<path
				d={t.token === 'dam' ? WATER : GLYPHS[t.token].d}
				transform={t.token === 'dam' ? 'translate(0 -13)' : 'translate(-12 -25)'}
				fill="none"
				stroke="white"
				stroke-width="2.6"
			/>
		</Piece>
		{#if t.n > 1 || t.token === 'timber'}
			<g transform="translate({t.box.x + 21} {t.box.y + 11})">
				<circle r="13" fill="var(--bw-timber)" stroke="white" stroke-width="2.5" />
				<text y="7" text-anchor="middle" class="count small" fill="white">{t.n}</text>
			</g>
		{/if}
	{/each}

	<SuitGlyph suit={g.suit as Suit} x={-R * 0.74} y={-R * 0.74} r={23} />
	{#if g.ruler}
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
	<g transform="translate(0 {R - 1})">
		<circle r="14" fill="var(--bw-glade)" stroke="var(--bw-{g.suit})" stroke-width="3" />
		<text y="6" text-anchor="middle" class="num" fill="var(--bw-glade-ink)">{index + 1}</text>
	</g>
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
