<!--
	The move in hand, drawn on the woods before it is sent: the glades chosen (a solid ring and a
	tick), the building or token where it would go, warriors arriving (+n), what is paid or removed
	(−n) and a battle against its defender. Inside the board's SVG; takes no taps.
-->
<script lang="ts">
	import type { PublicView } from '#lib/engine/briarwood.js';
	import { OWNER, R, slotsOf } from '../board.logic.js';
	import type { Board } from '../data.js';
	import type { Marks } from '../draft.js';
	import { seatVar } from '#lib/design/table/seats.js';
	import { glyphOf } from '../symbols.js';
	import Piece from './Piece.svelte';
	import { pxGladeLayout } from './px.js';

	let { pub, board, marks }: { pub: PublicView; board: Board; marks: Marks } = $props();
	const at = (g: number) => board.glades[g];
	const seatOf = (f: string) =>
		Math.max(
			0,
			pub.players.findIndex((p) => p.faction === f)
		) % 8;
	/** Where a planned building would stand: the first empty slot (or the last). */
	function slot(g: number) {
		const slots = slotsOf(pub, board, g);
		const free = slots.indexOf(null);
		const k = free < 0 ? slots.length - 1 : free;
		const s = pxGladeLayout({ warriors: 0, slots: slots.length, tokens: [] }).slots[k];
		return { x: at(g).x + s.x, y: at(g).y + s.y };
	}
</script>

{#snippet badge(x: number, y: number, text: string, fill: string, ink: string)}
	<g transform="translate({x} {y})">
		<rect x="-34" y="-22" width="68" height="44" rx="22" {fill} stroke="white" stroke-width="4" />
		<text y="10" text-anchor="middle" class="mark" fill={ink}>{text}</text>
	</g>
{/snippet}

<g aria-hidden="true" pointer-events="none">
	{#each marks.glades as g (g)}
		<g transform="translate({at(g).x} {at(g).y - R - 18})">
			<circle r="24" fill="var(--accent)" stroke="white" stroke-width="4" />
			<path d="M-11 1l7 8 15-17" fill="none" stroke="var(--accent-ink)" stroke-width="6" />
		</g>
	{/each}
	{#if marks.build}
		{@const s = slot(marks.build.glade)}
		<!-- a pad under its feet, in the accent -->
		<ellipse
			cx={s.x}
			cy={s.y - 2}
			rx="31"
			ry="14"
			fill="var(--accent)"
			stroke="white"
			stroke-width="4"
		/>
		{@const owner = OWNER[marks.build.building]}
		<Piece id={marks.build.building} x={s.x} y={s.y} seat={owner ? seatOf(owner) : null} />
	{/if}
	{#if marks.token}
		{@const gl = at(marks.token.glade)}
		<g transform="translate({gl.x - R * 0.98} {gl.y})">
			<circle r="27" fill="var(--accent)" stroke="white" stroke-width="4" />
			<path
				d={glyphOf(marks.token.token).d}
				transform="translate(-14 -14) scale(1.15)"
				fill={marks.token.token === 'unrest' ? 'var(--accent-ink)' : 'none'}
				stroke="var(--accent-ink)"
				stroke-width="2"
			/>
		</g>
	{/if}
	{#each marks.add as a (a.glade)}
		{@render badge(
			at(a.glade).x + R * 0.8,
			at(a.glade).y - R * 0.5,
			`+${a.n}`,
			'var(--accent)',
			'var(--accent-ink)'
		)}
	{/each}
	{#each marks.spend as a (a.glade)}
		{@render badge(
			at(a.glade).x + R * 0.8,
			at(a.glade).y + R * 0.55,
			`−${a.n}`,
			'var(--danger)',
			'white'
		)}
	{/each}
	{#if marks.battle}
		{@const gl = at(marks.battle.glade)}
		{@const s = seatOf(pub.players[marks.battle.defender]?.faction ?? '')}
		<g transform="translate({gl.x + R * 0.82} {gl.y - R * 0.62})">
			<circle r="31" fill={seatVar(s)} stroke="var(--danger)" stroke-width="7" />
			<path
				d="M-15 -15L13 13M15 -15L-13 13M6 16l10-10M-6 16l-10-10"
				fill="none"
				stroke={seatVar(s, 'on')}
				stroke-width="5"
				stroke-linecap="round"
			/>
		</g>
	{/if}
</g>

<style>
	.mark {
		font-size: 29px;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
	}
</style>
