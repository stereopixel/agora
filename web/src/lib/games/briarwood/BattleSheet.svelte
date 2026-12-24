<!--
	A battle, on a sheet beside its glade (`battle.ts`, docs/motion.md): the attacker on the left and
	the defender on the right, each in its colour, with its pieces there, the die it was given, the
	hits that comes to and why, and what it loses. Placed from the glade each frame (`sheet-place.ts`),
	so it follows the woods when they pan; on a phone it lies along the foot, the glade framed above it.
-->
<script lang="ts">
	import { paced } from '#lib/design/motion/paced.svelte.js';
	import { seatVar } from '#lib/design/table/seats.js';
	import type { Sheet } from './battle.js';
	import { FACTION_SHORT } from './data.js';
	import { emblemPic } from './px.js';
	import { placeSheet, type Rect } from './sheet-place.js';

	interface Props {
		sheet: Sheet;
		me: number;
		name: (seat: number) => string;
		wide: boolean;
		/** Glades with pieces in them: the sheet keeps off them where it can. */
		busy: Set<number>;
		/** No story tells it: it waits for a choice, and nothing in it moves. */
		still?: boolean;
		/** Its height, for the camera to keep the glade clear of it. */
		height?: number;
	}
	let { sheet, me, name, wide, busy, still = false, height = $bindable(0) }: Props = $props();

	const inBox = (r: DOMRect, s: DOMRect): Rect => ({
		x: r.x - s.x,
		y: r.y - s.y,
		w: r.width,
		h: r.height
	});
	/** Beside the glade, measured again every frame. */
	function beside(el: HTMLElement) {
		let raf = 0;
		let seen = '';
		const tick = () => {
			raf = requestAnimationFrame(tick);
			const stage = el.parentElement;
			const at = stage?.querySelector(`[data-glade="${sheet.glade}"]`);
			if (!stage || !at) return;
			const s = stage.getBoundingClientRect();
			const g = inBox(at.getBoundingClientRect(), s);
			const now = [s.width, s.height, g.x, g.y, g.w, el.offsetWidth, el.offsetHeight, wide]
				.map((v) => (typeof v === 'number' ? Math.round(v) : v))
				.join();
			if (now === seen) return;
			seen = now;
			const others = [...stage.querySelectorAll('[data-glade]')]
				.filter((o) => o !== at)
				.map((o) => ({
					box: inBox(o.getBoundingClientRect(), s),
					weight: busy.has(Number(o.getAttribute('data-glade'))) ? 1 : 0.2
				}));
			const p = placeSheet(
				{ w: s.width, h: s.height },
				{ w: el.offsetWidth, h: el.offsetHeight },
				g,
				others,
				!wide
			);
			el.style.left = `${p.x}px`;
			el.style.top = `${p.y}px`;
		};
		tick();
		return () => cancelAnimationFrame(raf);
	}
	const hitWords = (n: number) => `${n} hit${n === 1 ? '' : 's'}`;
</script>

<div
	bind:offsetHeight={height}
	class="sheet pop-sheet"
	class:wide
	class:still
	data-battle-sheet
	aria-hidden="true"
	{@attach beside}
	{@attach paced}
>
	{#each sheet.sides as side, k (k)}
		<section style:--seat={seatVar(side.seat, 'tag')} style:--on-seat={seatVar(side.seat, 'on')}>
			<header>
				<b>{side.seat === me ? 'You' : name(side.seat)}</b>
				<small>{FACTION_SHORT[side.faction]} · {k ? 'defends' : 'attacks'}</small>
			</header>
			<div class="body">
				<div class="units">
					{#each side.units as u (u.id)}
						<span class="unit" class:gone={u.lost >= u.n}>
							{#if u.img}<img src={u.img} alt="" />{/if}
							{#if u.lost}<b class="minus num" {@attach paced}>−{u.lost}</b>
							{:else if u.n > 1 || /^(warrior|sword|ally|hired)/.test(u.name[0])}
								<b class="n num">{u.n}</b>
							{/if}
						</span>
					{/each}
				</div>
				<div class="roll">
					{#if side.die !== null}
						<span
							class="die num"
							class:thrown={sheet.stage === 'dice'}
							class:second={k}
							{@attach paced}
						>
							{side.die}
						</span>
					{:else if side.hits !== null}
						<!-- an ambush card hits before any die -->
						<img class="card" src={emblemPic('emblem-ambush')} alt="" {@attach paced} />
					{:else}
						<span class="die blank"></span>
					{/if}
					<span class="said">
						{#if side.hits !== null}
							<b class:late={side.die !== null && sheet.stage === 'dice'} {@attach paced}>
								{hitWords(side.hits)}
							</b>
						{/if}
						{#if side.got}<small>{side.got} die</small>{/if}
					</span>
				</div>
				<!-- one line for why the hits aren't the die, one for the losses: their room is always kept -->
				<p class="why">
					{#each side.notes as n (n)}<span
							class:late={side.die !== null && sheet.stage === 'dice'}
							{@attach paced}
						>
							{n}
						</span>{/each}
				</p>
				<p class="loss">
					{#if side.loss}<b {@attach paced}>{side.loss}</b>{/if}
				</p>
			</div>
		</section>
	{/each}
</div>

<style>
	.sheet {
		position: absolute;
		z-index: 20;
		display: grid;
		width: calc(100% - 1rem);
		grid-template-columns: 1fr 1fr;
		animation: enter 0.28s cubic-bezier(0.3, 1.3, 0.5, 1) backwards;
		pointer-events: none;
	}
	.sheet.wide {
		width: 23rem;
	}
	section {
		display: flex;
		min-width: 0;
		flex-direction: column;
	}
	section + section {
		border-left: 1px solid var(--line);
	}
	header {
		padding: 0.35rem 0.75rem;
		background: var(--seat);
		color: var(--on-seat);
		line-height: 1.2;
	}
	header b {
		display: block;
		overflow: hidden;
		font: 800 1.05rem/1.2 var(--font-brand);
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	header small {
		display: block;
		font-size: 0.78rem;
		font-weight: 600;
	}
	.body {
		padding: 0.5rem 0.75rem 0.6rem;
	}
	.units {
		display: flex;
		min-height: 3.1rem;
		flex-wrap: wrap;
		align-items: end;
		gap: 0.3rem 0.55rem;
	}
	.unit {
		position: relative;
		display: grid;
		width: 2.5rem;
		height: 2.9rem;
	}
	.unit img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: contain;
		object-position: bottom;
		transition: opacity 0.35s 0.12s;
	}
	.gone img {
		opacity: 0.3;
	}
	.unit b {
		position: absolute;
		top: -0.15rem;
		right: -0.4rem;
		min-width: 1.35rem;
		border-radius: 999px;
		padding: 0 0.3rem;
		background: var(--seat);
		box-shadow: 0 0 0 1.5px var(--surface);
		color: var(--on-seat);
		font: 800 0.85rem/1.35rem var(--font-brand);
		text-align: center;
	}
	.unit .minus {
		background: var(--ink);
		color: var(--surface);
		animation: knock 0.35s 0.12s cubic-bezier(0.3, 1.5, 0.5, 1) backwards;
	}
	.roll {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		margin-top: 0.5rem;
	}
	.die {
		display: grid;
		width: 3.3rem;
		height: 3.3rem;
		flex: none;
		place-items: center;
		border: 2px solid var(--shadow-ink);
		border-radius: 0.8rem;
		background: var(--seat);
		color: var(--on-seat);
		font: 800 2.1rem/1 var(--font-brand);
	}
	.card {
		width: 3.3rem;
		height: 3.3rem;
		object-fit: contain;
		animation: knock 0.4s cubic-bezier(0.3, 1.5, 0.5, 1) backwards;
	}
	.blank {
		border: 2px dashed var(--line);
		background: none;
	}
	.thrown {
		animation: tumble 0.75s cubic-bezier(0.2, 0.9, 0.3, 1.15) backwards;
	}
	.second {
		animation-delay: 0.1s;
	}
	.said b {
		display: block;
		font: 800 1.2rem/1.2 var(--font-brand);
		white-space: nowrap;
	}
	.said small {
		font-size: 0.8rem;
		font-weight: 600;
	}
	.late {
		animation: say 0.3s 0.85s ease-out backwards;
	}
	.why {
		min-height: 1.1rem;
		margin-top: 0.4rem;
		font-size: 0.82rem;
		font-weight: 600;
		line-height: 1.1rem;
	}
	.why span {
		display: block;
	}
	.loss {
		min-height: 2.4rem;
		margin-top: 0.3rem;
		font-size: 0.92rem;
		line-height: 1.2rem;
	}
	.loss b {
		display: block;
		animation: say 0.3s 0.3s ease-out backwards;
	}
	.still,
	.still * {
		animation: none;
	}
	.sheet:not(.wide) {
		& .body {
			padding: 0.35rem 0.6rem 0.4rem;
		}
		& .units {
			min-height: 2.5rem;
		}
		& .unit {
			width: 2rem;
			height: 2.4rem;
		}
		& .card {
			width: 2.6rem;
			height: 2.6rem;
		}
		& .die {
			width: 2.6rem;
			height: 2.6rem;
			font-size: 1.7rem;
		}
	}
	@keyframes enter {
		from {
			opacity: 0;
			transform: translateY(0.6rem) scale(0.94);
		}
	}
	@keyframes tumble {
		from {
			opacity: 0;
			transform: translateY(-4rem) rotate(-300deg) scale(0.6);
		}
	}
	@keyframes say {
		from {
			opacity: 0;
			transform: translateY(0.3rem);
		}
	}
	@keyframes knock {
		from {
			opacity: 0;
			transform: scale(2);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.sheet,
		.sheet * {
			animation: none;
			transition: none;
		}
	}
</style>
