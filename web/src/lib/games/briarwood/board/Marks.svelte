<!--
	The move in hand, drawn on the woods before it is sent: the glades chosen (a solid ring and a
	tick), the building or token where it would go, warriors arriving (+n), what is paid or removed
	(−n) and a battle against its defender. Inside the board's SVG; takes no taps.
-->
<script lang="ts">
	import type { PublicView } from '#lib/engine/briarwood.js';
	import { ART, R, slotsOf } from '../board.logic.js';
	import type { Board } from '../data.js';
	import type { Marks } from '../draft.js';
	import { GLYPHS } from '../mat.js';
	import Piece from './Piece.svelte';
	import { gladeLayout } from './layout.js';

	let { pub, board, marks }: { pub: PublicView; board: Board; marks: Marks } = $props();
	const at = (g: number) => board.glades[g];
	const seatOf = (f: string) =>
		Math.max(
			0,
			pub.players.findIndex((p) => p.faction === f)
		) % 8;
	const WATER = 'M-13 -4q6.5 -6 13 0t13 0M-13 6q6.5 -6 13 0t13 0';
	/** Where a planned building would stand: the first empty slot (or the last). */
	function slot(g: number) {
		const slots = slotsOf(pub, board, g);
		const free = slots.indexOf(null);
		const k = free < 0 ? slots.length - 1 : free;
		const s = gladeLayout({ warriors: 0, slots: slots.length, tokens: [] }).slots[k];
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
		<circle cx={at(g).x} cy={at(g).y} r={R + 17} fill="none" stroke="white" stroke-width="20" />
		<circle
			cx={at(g).x}
			cy={at(g).y}
			r={R + 17}
			fill="none"
			stroke="var(--accent)"
			stroke-width="13"
		/>
		<g transform="translate({at(g).x} {at(g).y - R - 18})">
			<circle r="24" fill="var(--accent)" stroke="white" stroke-width="4" />
			<path d="M-11 1l7 8 15-17" fill="none" stroke="var(--accent-ink)" stroke-width="6" />
		</g>
	{/each}
	{#if marks.forest !== null}
		{@const f = board.forests[marks.forest]}
		<circle cx={f.x} cy={f.y} r="62" fill="none" stroke="white" stroke-width="18" />
		<circle cx={f.x} cy={f.y} r="62" fill="none" stroke="var(--accent)" stroke-width="11" />
	{/if}
	{#if marks.build}
		{@const s = slot(marks.build.glade)}
		<ellipse
			cx={s.x}
			cy={s.y + 22}
			rx="29"
			ry="18"
			fill="var(--accent)"
			stroke="white"
			stroke-width="4"
		/>
		<Piece id={marks.build.building} x={s.x} y={s.y + 27} tint="var(--accent)" scale={1.22}>
			<path
				d={ART[marks.build.building]}
				transform="translate(-17 -31) scale(1.42)"
				fill="none"
				stroke="var(--accent-ink)"
				stroke-width="2.4"
			/>
		</Piece>
	{/if}
	{#if marks.token}
		{@const gl = at(marks.token.glade)}
		<g transform="translate({gl.x - R * 0.98} {gl.y})">
			<circle r="27" fill="var(--accent)" stroke="white" stroke-width="4" />
			{#if marks.token.token === 'dam'}
				<path d={WATER} fill="none" stroke="var(--accent-ink)" stroke-width="3" />
			{:else}
				<path
					d={GLYPHS[marks.token.token].d}
					transform="translate(-14 -14) scale(1.15)"
					fill={marks.token.token === 'unrest' ? 'var(--accent-ink)' : 'none'}
					stroke="var(--accent-ink)"
					stroke-width="2"
				/>
			{/if}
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
			<circle r="31" fill="var(--seat-{s})" stroke="var(--danger)" stroke-width="7" />
			<path
				d="M-15 -15L13 13M15 -15L-13 13M6 16l10-10M-6 16l-10-10"
				fill="none"
				stroke="var(--on-seat-{s})"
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
