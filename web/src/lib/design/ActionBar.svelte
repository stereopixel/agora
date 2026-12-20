<!--
	Everything a player could do in this phase, as tiles that stay put all game: a picture of what
	it makes (`item.art`, the game's `artView`, or `item.icon`), its name and its cost (`item.tokens`
	rendered by shared `CostChips`, or `costView`). Tiles follow the two-tier highlight standard in
	`ActionTile`: primary/paid clickable moves glow in the accent, free/utility/sheet moves get a
	crisp solid border without glow, active modes stay highlighted, and blocked tiles are muted
	(never dashed) with a tap-to-explain reason bubble.

	Every tile has one height, so nothing here changes the mat's height mid-game. In a row (the mat
	below the board), what doesn't fit goes behind a labelled "More" button, never onto a second
	line; `aside` items always show at the row's end.
-->
<script lang="ts" module>
	import type { IconName } from './Icon.svelte';
	import type { CostToken } from './CostChips.svelte';

	export interface ActionItem {
		id: string;
		label: string;
		icon?: IconName;
		/** Painted artwork URL for this action (used when `icon` is omitted). */
		art?: string;
		/** Structured cost tokens rendered by shared `CostChips`. */
		tokens?: readonly CostToken[];
		/** Legacy/custom cost value, drawn under the label by the bar's `costView`. */
		cost?: unknown;
		/** A short line under the label instead of a cost ("1 a turn"). */
		note?: string;
		/** What it does, shown when a mouse rests on it. */
		help?: string;
		/** Null: it can be done now. Else why not. */
		why: string | null;
		/** A few words shown on the tile when there's room ("Need 1 grain"); `why` still pops on tap. */
		short?: string;
		/** A mode that's active (a build waiting for its spot on the board). */
		on?: boolean;
		/** Opens something rather than acting (a sheet): shown with a chevron. */
		opens?: boolean;
		/** Apart from the tiles (Trade): full width beside the board, last in a row. */
		aside?: boolean;
		/** Highlight tier override (`primary` adds accent glow even without a cost). */
		emphasis?: 'primary' | 'secondary';
		/** A number badge (cards waiting). */
		badge?: number;
		onclick: () => void;
	}
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import { fade } from 'svelte/transition';
	import { prefersReducedMotion } from 'svelte/motion';
	import Icon from './Icon.svelte';
	import ActionTile from './ActionTile.svelte';
	import { useBlockedFeedback } from './blocked.svelte.js';

	interface Props {
		items: ActionItem[];
		/** Draws an item's `cost` (the game's own resource chips); `dense` in a row. */
		costView?: Snippet<[unknown, boolean]>;
		/** Draws the picture of an item without `art` or `icon` (the piece it builds). */
		artView?: Snippet<[ActionItem]>;
		label?: string;
		/** Two by two, every action shown (a column beside the board has the height). */
		grid?: boolean;
		/** In the column: three smaller tiles across, for a game with many actions. */
		dense?: boolean;
		class?: string;
	}
	let {
		items,
		costView,
		artView,
		label = 'Actions',
		grid = false,
		dense = false,
		class: klass = ''
	}: Props = $props();
	const motion = $derived(prefersReducedMotion.current ? 0 : 1);

	const tiles = $derived(items.filter((a) => !a.aside));
	const asides = $derived(items.filter((a) => a.aside));

	const feedback = useBlockedFeedback(2600);
	function tap(a: ActionItem) {
		if (a.why) return feedback.tell(a.id, a.why);
		feedback.clear();
		more = false;
		a.onclick();
	}

	const tileVariant = $derived(grid ? (dense ? 'dense' : 'roomy') : 'tile');

	// ---- overflow: as many tiles as fit the row, the rest behind "More" -------------------------

	let row = $state<HTMLElement>();
	let ruler = $state<HTMLElement>();
	/** How many fit before "More", or all of them. */
	let fit = $state(Infinity);
	let more = $state(false);
	const MORE_W = 62;
	const GAP = 6;
	/**
	 * When they don't all fit, what you can do now comes first and the blocked ones go behind
	 * "More" (each keeps its place among its kind), so a phone always shows the live moves.
	 */
	const ordered = $derived(
		fit >= tiles.length ? tiles : [...tiles.filter((a) => !a.why), ...tiles.filter((a) => a.why)]
	);
	$effect(() => {
		if (grid) return void (fit = Infinity);
		if (!row || !ruler) return;
		const r = row;
		const m = ruler;
		const list = tiles;
		const apart = asides;
		const measure = () => {
			const width = new Map(
				[...m.children].map((c) => [(c as HTMLElement).dataset.id, (c as HTMLElement).offsetWidth])
			);
			const w = (x: ActionItem) => (width.get(x.id) ?? 0) + GAP;
			const room = r.clientWidth - apart.reduce((a, x) => a + w(x), 0);
			const all = list.reduce((a, x) => a + w(x), -GAP);
			if (all <= room) return void (fit = Infinity);
			const order = [...list.filter((a) => !a.why), ...list.filter((a) => a.why)];
			let used = MORE_W;
			let n = 0;
			for (const x of order) {
				if (used + w(x) > room) break;
				used += w(x);
				n++;
			}
			fit = Math.max(1, n);
		};
		const ro = new ResizeObserver(measure);
		ro.observe(r);
		measure();
		// the buttons' widths depend on the loaded fonts, so measure again once they are in
		let live = true;
		void document.fonts?.ready.then(() => live && measure());
		return () => {
			live = false;
			ro.disconnect();
		};
	});
	const shown = $derived(fit >= ordered.length ? ordered : ordered.slice(0, fit));
	const hidden = $derived(fit >= ordered.length ? [] : ordered.slice(fit));
	const hiddenOn = $derived(hidden.some((a) => a.on));

	function onkeydown(e: KeyboardEvent) {
		if (e.key === 'Escape' && more) {
			e.preventDefault();
			more = false;
		}
	}
	function onpointerdown(e: PointerEvent) {
		if (more && !(e.target as HTMLElement).closest('[data-more]')) more = false;
	}
</script>

<svelte:window {onkeydown} {onpointerdown} />

<div class="relative w-full {klass}">
	{#if !grid}
		<!-- every button at its natural width, unseen: what decides how many fit -->
		<div bind:this={ruler} class="ruler" aria-hidden="true" inert>
			{#each tiles as a (a.id)}<span class="flex" data-id={a.id}>
					<ActionTile item={a} variant="tile" {costView} {artView} ghost ontap={tap} />
				</span>{/each}
			{#each asides as a (a.id)}<span class="flex" data-id={a.id}>
					<ActionTile item={a} variant="aside" {costView} {artView} ghost ontap={tap} />
				</span>{/each}
		</div>
	{/if}
	<div
		class="bar"
		class:cells={grid}
		class:dense={grid && dense}
		style="--cols: {dense || tiles.length === 3 ? 3 : 2}"
		role="toolbar"
		aria-label={label}
	>
		<div bind:this={row} class="tiles">
			{#each shown as a (a.id)}
				<span class="slot">
					<ActionTile
						item={a}
						variant={tileVariant}
						{grid}
						{costView}
						{artView}
						toldText={feedback.told?.id === a.id ? feedback.told.text : null}
						ontap={tap}
					/>
				</span>
			{/each}
			{#if hidden.length}
				<span class="slot" data-more>
					<button
						type="button"
						class="more-btn"
						class:on={hiddenOn}
						aria-expanded={more}
						aria-haspopup="true"
						onclick={() => (more = !more)}
					>
						<span class="art"><Icon name="more" size={18} /></span>
						<span class="name">More</span>
						<span class="note">{hidden.length}</span>
					</button>
					{#if more}
						<div
							class="popover"
							role="group"
							aria-label="More actions"
							transition:fade={{ duration: 100 * motion }}
						>
							{#each hidden as a (a.id)}
								<span class="relative flex">
									<ActionTile
										item={a}
										variant="menu"
										{grid}
										{costView}
										{artView}
										toldText={feedback.told?.id === a.id ? feedback.told.text : null}
										ontap={tap}
									/>
								</span>
							{/each}
						</div>
					{/if}
				</span>
			{/if}
			{#if !grid}
				{#each asides as a (a.id)}
					<span class="slot apart">
						<ActionTile
							item={a}
							variant="aside"
							{grid}
							{costView}
							{artView}
							toldText={feedback.told?.id === a.id ? feedback.told.text : null}
							ontap={tap}
						/>
					</span>
				{/each}
			{/if}
		</div>
		{#if grid}
			{#each asides as a (a.id)}
				<span class="relative flex">
					<ActionTile
						item={a}
						variant="aside"
						{grid}
						{costView}
						{artView}
						toldText={feedback.told?.id === a.id ? feedback.told.text : null}
						ontap={tap}
					/>
				</span>
			{/each}
		{/if}
	</div>
</div>

<style>
	.bar {
		display: flex;
		width: 100%;
		flex-direction: column;
		gap: 6px;
	}
	.tiles {
		display: flex;
		width: 100%;
		justify-content: center;
		gap: 6px;
	}
	.slot {
		position: relative;
		display: flex;
		flex: 1 1 0;
		max-width: 7.5rem;
	}
	.slot.apart {
		flex: none;
		margin-left: 4px;
	}
	.cells .tiles {
		display: grid;
		grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
	}
	.cells .slot {
		max-width: none;
	}
	.ruler {
		position: absolute;
		visibility: hidden;
		display: flex;
		gap: 6px;
		pointer-events: none;
		white-space: nowrap;
	}
	.more-btn {
		display: flex;
		width: 100%;
		height: 3.9rem;
		min-width: 3.9rem;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.1rem;
		border-radius: 0.85rem;
		border: 1.5px solid color-mix(in oklab, var(--ink) 35%, var(--line-strong));
		background: var(--surface);
		padding: 0.3rem 0.4rem;
		color: var(--ink);
		box-shadow: 0 1px 0 var(--line);
	}
	.more-btn.on {
		border-color: var(--accent);
		background: var(--accent-soft);
		box-shadow: 0 0 0 1.5px var(--accent);
	}
	.more-btn .art {
		display: grid;
		height: 1.2rem;
		place-items: center;
	}
	.more-btn .name {
		font-size: 0.75rem;
		font-weight: 650;
		line-height: 1.1;
	}
	.more-btn .note {
		font-size: 0.7rem;
		line-height: 1.1;
		color: var(--ink-soft);
	}
	.popover {
		position: absolute;
		right: 0;
		bottom: calc(100% + 8px);
		z-index: 30;
		display: flex;
		min-width: 12rem;
		flex-direction: column;
		gap: 6px;
		border-radius: 1rem;
		background: var(--surface);
		padding: 0.5rem;
		box-shadow: var(--shadow-float);
	}
</style>
