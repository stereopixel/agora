<!--
	The Monastery Board (M16): rendered inside a wide centered overlay with ZERO scrollbars.
	Top band sits over the painted starry night sky (8-evening Moon track in one row); lower band
	sits over the painted medieval abbey (clockwise 9×5 ring of spaces 0–22 on the cobblestone
	perimeter path, seat-tinted Monk pawns, and the 9 / 14 / 18 Beer Nobles exchange in the
	central cloister courtyard).
-->
<script lang="ts">
	import type { PublicView } from '#lib/engine/taproom.js';
	import { RULES, TURN_TRACK, bonusShort, bonusText } from './data.js';
	import { paint } from './paint.js';

	interface Props {
		pub: PublicView;
		name: (seat: number) => string;
		compact?: boolean;
		onexpand?: () => void;
	}
	let { pub, name, compact = false, onexpand }: Props = $props();

	const at = (n: number) => pub.players.flatMap((p, s) => (p.monastery === n ? [s] : []));

	/** Clockwise ring around a 9×5 grid (23 spaces, 0–22): top (19..22, 0, 1..4), right (5, 6), bottom (7..15), left (16..18). */
	const FULL_RING: { n: number; col: number; row: string }[] = [
		{ n: 19, col: 1, row: '1' },
		{ n: 20, col: 2, row: '1' },
		{ n: 21, col: 3, row: '1' },
		{ n: 22, col: 4, row: '1' },
		{ n: 0, col: 5, row: '1' },
		{ n: 1, col: 6, row: '1' },
		{ n: 2, col: 7, row: '1' },
		{ n: 3, col: 8, row: '1' },
		{ n: 4, col: 9, row: '1' },
		{ n: 5, col: 9, row: '2 / 4' },
		{ n: 6, col: 9, row: '4' },
		{ n: 7, col: 9, row: '5' },
		{ n: 8, col: 8, row: '5' },
		{ n: 9, col: 7, row: '5' },
		{ n: 10, col: 6, row: '5' },
		{ n: 11, col: 5, row: '5' },
		{ n: 12, col: 4, row: '5' },
		{ n: 13, col: 3, row: '5' },
		{ n: 14, col: 2, row: '5' },
		{ n: 15, col: 1, row: '5' },
		{ n: 16, col: 1, row: '4' },
		{ n: 17, col: 1, row: '3' },
		{ n: 18, col: 1, row: '2' }
	];
</script>

<div class="monastery-board" class:compact>
	{#if onexpand}
		<button type="button" class="expand-btn" onclick={onexpand} title="Expand Monastery">
			Expand ↗
		</button>
	{/if}
	<!-- Top night-sky Moon Turn Track (Evenings 1–8) -->
	<section class="night-sky" aria-label="Turn Track">
		<ol class="moon-row">
			{#each TURN_TRACK as t (t.turn)}
				<li
					class:now={t.turn === pub.turn}
					class:past={t.turn < pub.turn}
					title="Evening {t.turn}: {t.text}"
				>
					<span class="moon-disc num">
						{#if t.turn === pub.turn}
							<img class="moon-token" src={paint.moon()} alt="" />
						{/if}
						{t.turn}
					</span>
					<span class="moon-text">{t.text}</span>
				</li>
			{/each}
		</ol>
	</section>

	<!-- Clockwise Ring Monastery Track (0–22) with Nobles Exchange in the Courtyard -->
	<section class="abbey-ring" aria-label="Monastery Track">
		<div class="ring-grid">
			{#each FULL_RING as cell (cell.n)}
				{@const b = RULES.monastery[cell.n]}
				{@const here = at(cell.n)}
				<div
					class="step"
					class:start={cell.n === 0}
					class:bonus={b.type !== 'none'}
					class:occupied={here.length > 0}
					style="grid-column: {cell.col}; grid-row: {cell.row}"
					title="Space {cell.n}{b.type !== 'none' ? `: ${bonusText(b)}` : ''}"
				>
					<span class="step-num num">{cell.n === 0 ? '0 ▶' : cell.n}</span>
					{#if b.type !== 'none'}
						<span class="step-reward">{bonusShort(b)}</span>
					{/if}
					{#if here.length}
						<span class="pawns">
							{#each here as s (s)}
								<img class="monk-pawn" src={paint.monk(s)} alt={name(s)} title={name(s)} />
							{/each}
						</span>
					{/if}
					<span class="sr-only">{here.map(name).join(', ')}</span>
				</div>
			{/each}

			<!-- Center Courtyard: Nobles Beer Exchange -->
			<div class="courtyard" aria-label="Nobles">
				<h3>Nobles</h3>
				<ul class="noble-tiers">
					{#each RULES.nobleCosts as c, i (i)}
						<li>
							<span class="beer-cost num">{c} Beer</span>
							<span>→</span>
							<b class="num">{i + 1} Noble{i > 0 ? 's' : ''}</b>
						</li>
					{/each}
				</ul>
				<p class="courtyard-note">Pass or land to claim. Past 22 wraps to 0.</p>
			</div>
		</div>
	</section>
</div>

<style>
	.monastery-board {
		position: relative;
		display: flex;
		flex-direction: column;
		gap: 0.7rem;
		height: 100%;
		padding: 0.9rem;
		border-radius: 0.85rem;
		border: 2px solid #59391d;
		background:
			linear-gradient(
				180deg,
				rgb(12 18 30 / 0.22) 0%,
				rgb(16 14 12 / 0.1) 24%,
				rgb(16 14 12 / 0.18) 100%
			),
			url('/art/taproom/storybook/monastery-board.webp') center / 100% 100% no-repeat;
		box-shadow:
			inset 0 2px 10px rgb(0 0 0 / 0.35),
			0 8px 24px rgb(0 0 0 / 0.4);
	}
	.monastery-board.compact {
		gap: 0.55rem;
		padding: 0.7rem;
	}
	.monastery-board.compact .night-sky {
		padding: 0.4rem;
	}
	.monastery-board.compact .moon-row {
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 0.35rem;
	}
	.monastery-board.compact .moon-text {
		font-size: 0.72rem;
	}
	.monastery-board.compact .ring-grid {
		grid-template-rows: repeat(5, minmax(3.25rem, 1fr));
		gap: 0.3rem;
	}
	.monastery-board.compact .step {
		padding: 0.15rem 0.06rem;
		border-radius: 0.5rem;
	}
	.monastery-board.compact .step-num {
		font-size: 0.68rem;
	}
	.monastery-board.compact .step-reward {
		font-size: 0.58rem;
		letter-spacing: -0.02em;
	}
	.monastery-board.compact .monk-pawn {
		height: 26px;
	}
	@media (min-width: 2000px) {
		.monastery-board.compact {
			gap: 0.75rem;
			padding: 0.9rem;
		}
		.monastery-board.compact .moon-text {
			font-size: 0.82rem;
		}
		.monastery-board.compact .step-num {
			font-size: 0.82rem;
		}
		.monastery-board.compact .step-reward {
			font-size: 0.76rem;
		}
		.monastery-board.compact .monk-pawn {
			height: 34px;
		}
		.monastery-board.compact .courtyard {
			padding: 0.9rem 1.1rem;
			gap: 0.55rem;
		}
		.monastery-board.compact .courtyard h3 {
			font-size: 1.1rem;
		}
		.monastery-board.compact .noble-tiers {
			font-size: 0.92rem;
			gap: 0.45rem;
		}
		.monastery-board.compact .courtyard-note {
			font-size: 0.82rem;
		}
	}
	.monastery-board.compact .courtyard {
		padding: 0.65rem 0.85rem;
		gap: 0.4rem;
	}
	.monastery-board.compact .courtyard h3 {
		font-size: 0.98rem;
	}
	.monastery-board.compact .noble-tiers {
		font-size: 0.82rem;
		gap: 0.35rem;
	}
	.monastery-board.compact .courtyard-note {
		font-size: 0.74rem;
	}
	.expand-btn {
		position: absolute;
		top: 0.4rem;
		right: 0.45rem;
		z-index: 4;
		border-radius: 999px;
		border: 1px solid rgb(214 176 106 / 0.5);
		background: rgb(14 20 34 / 0.85);
		padding: 0.12rem 0.55rem;
		font-size: 0.7rem;
		font-weight: 700;
		color: var(--tp-gold);
		cursor: pointer;
	}
	.expand-btn:hover {
		border-color: var(--on-plate-hot);
	}
	.night-sky {
		padding: 0.45rem 0.5rem;
		border-radius: 0.7rem;
		border: 1px solid rgb(120 156 214 / 0.3);
		background: rgb(14 22 38 / 0.62);
		color: #f4ecd8;
	}
	.moon-row {
		display: grid;
		grid-template-columns: repeat(8, minmax(0, 1fr));
		gap: 0.35rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	@media (max-width: 640px) {
		.moon-row {
			grid-template-columns: repeat(4, minmax(0, 1fr));
		}
	}
	.moon-row li {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.2rem;
		padding: 0.3rem 0.25rem;
		border-radius: 0.5rem;
		border: 1px solid rgb(255 255 255 / 0.12);
		background: rgb(255 255 255 / 0.06);
		text-align: center;
		min-width: 0;
	}
	.moon-row li.now {
		border-color: var(--tp-gold);
		background: color-mix(in srgb, var(--tp-gold) 24%, #1f2a3e);
		box-shadow: 0 0 0 1px var(--tp-gold);
	}
	.moon-row li.past {
		opacity: 0.52;
	}
	.moon-disc {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.15rem;
		min-width: 1.6rem;
		height: 1.6rem;
		padding: 0 0.3rem;
		border-radius: 999px;
		background: #364564;
		border: 1px solid var(--tp-gold);
		font-size: 0.8125rem;
		font-weight: 800;
		color: #f6ecd6;
	}
	.moon-token {
		height: 1.1rem;
		width: auto;
	}
	.moon-text {
		font-size: 0.72rem;
		line-height: 1.15;
		color: #e6dcc4;
	}

	/* Abbey Ring Track — fits width and stretches vertically with ZERO scrollbars */
	.abbey-ring {
		flex: 1;
		display: flex;
		min-height: 0;
		padding: 0.35rem;
		border-radius: 0.75rem;
		background: transparent;
	}
	.ring-grid {
		flex: 1;
		display: grid;
		grid-template-columns: repeat(9, minmax(0, 1fr));
		grid-template-rows: repeat(5, minmax(3.6rem, 1fr));
		gap: 0.38rem;
		width: 100%;
	}
	.step {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.1rem;
		padding: 0.25rem 0.2rem;
		border-radius: 0.6rem;
		border: 1px solid rgb(56 40 24 / 0.55);
		background: rgb(246 236 214 / 0.86);
		color: #24180e;
		text-align: center;
		min-width: 0;
		box-shadow: 0 1px 4px rgb(0 0 0 / 0.28);
	}
	.step.start {
		border: 2px solid #9c6f22;
		background: #f5df9c;
	}
	.step.bonus {
		border-color: #7c5624;
		background: #fbf3de;
		box-shadow:
			inset 0 0 0 1px rgb(180 130 48 / 0.35),
			0 1px 4px rgb(0 0 0 / 0.28);
	}
	.step.occupied {
		box-shadow: 0 0 0 2px var(--accent);
	}
	.step-num {
		font-size: 0.75rem;
		font-weight: 800;
		line-height: 1;
	}
	.step-reward {
		font-size: 0.72rem;
		font-weight: 700;
		line-height: 1.05;
		color: #5b3714;
		overflow: hidden;
		text-overflow: ellipsis;
		max-width: 100%;
	}
	.pawns {
		display: flex;
		gap: 0.1rem;
		align-items: flex-end;
		justify-content: center;
		margin-top: 0.1rem;
	}
	.monk-pawn {
		height: 28px;
		width: auto;
		filter: drop-shadow(0 1px 2px rgb(0 0 0 / 0.45));
	}

	/* Center Courtyard — compact card centered over the cloister */
	.courtyard {
		grid-column: 3 / 8;
		grid-row: 2 / 5;
		align-self: center;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.45rem;
		padding: 0.75rem 1rem;
		border-radius: 0.75rem;
		border: 1px solid rgb(214 176 106 / 0.45);
		background: rgb(26 18 12 / 0.84);
		color: #f6ecd6;
		text-align: center;
		box-shadow: 0 6px 20px rgb(0 0 0 / 0.45);
	}
	.courtyard h3 {
		margin: 0;
		font-size: 1rem;
		font-weight: 800;
		color: var(--tp-gold);
	}
	.noble-tiers {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.4rem 0.65rem;
		margin: 0;
		padding: 0;
		list-style: none;
		font-size: 0.875rem;
	}
	.noble-tiers li {
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
		padding: 0.25rem 0.6rem;
		border-radius: 999px;
		background: rgb(255 255 255 / 0.08);
		border: 1px solid rgb(255 255 255 / 0.16);
	}
	.beer-cost {
		color: #9ed4ff;
		font-weight: 700;
	}
	.courtyard-note {
		margin: 0;
		font-size: 0.78rem;
		color: #d6c8ad;
	}
</style>
