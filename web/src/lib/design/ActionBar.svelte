<!--
	Everything a player could do in this phase, as tiles that stay put all game: a picture of what
	it makes (the game's `artView`, else the item's icon), its name and its cost (`costView`, which
	fades what you're short of). A tile is ready (solid; a buy you can afford glows in the accent), on (its mode is active: tap the board), or
	blocked: muted, and tapping it says why ("Need 1 brick", "Roll first") right there, so phones see
	the reason too. Beside the board (`grid`) tiles sit two by two (three
	across when there are three) with room for a short reason
	under the cost; `aside` items (Trade: it opens a whole form) sit apart, full width below.

	Every tile has one height, so nothing here changes the mat's height mid-game. In a row (the mat
	below the board), what doesn't fit goes behind a labelled "More" button, never onto a second
	line; `aside` items always show at the row's end.
-->
<script lang="ts" module>
	import type { IconName } from './Icon.svelte';

	export interface ActionItem {
		id: string;
		label: string;
		icon?: IconName;
		/** What it costs, drawn under the label by the bar's `costView`. */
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
	import { tooltip } from './tooltip.js';

	interface Props {
		items: ActionItem[];
		/** Draws an item's `cost` (the game's own resource chips); `dense` in a row. */
		costView?: Snippet<[unknown, boolean]>;
		/** Draws the picture of an item without an `icon` (the piece it builds). */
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

	/** The blocked action whose reason shows, and when it goes away. */
	let told = $state<string | null>(null);
	let timer: ReturnType<typeof setTimeout> | undefined;
	function tell(id: string) {
		told = id;
		clearTimeout(timer);
		timer = setTimeout(() => (told = null), 2600);
	}
	function tap(a: ActionItem) {
		if (a.why) return tell(a.id);
		told = null;
		more = false;
		a.onclick();
	}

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

{#snippet art(a: ActionItem)}
	<span class="art" aria-hidden="true">
		{#if a.icon}<Icon name={a.icon} size={18} />{:else if artView}{@render artView(a)}{/if}
	</span>
{/snippet}

{#snippet why(a: ActionItem, inMenu: boolean, ghost: boolean)}
	{#if a.why && !ghost}<span id="why-{a.id}" class="sr-only">{a.why}</span>{/if}
	{#if told === a.id && a.why && !ghost}
		<span
			class="why"
			class:in-menu={inMenu}
			role="status"
			transition:fade={{ duration: 120 * motion }}
		>
			{a.why}
		</span>
	{/if}
{/snippet}

{#snippet tile(a: ActionItem, inMenu: boolean, ghost = false)}
	<button
		class="act"
		class:menu={inMenu}
		class:on={a.on}
		class:blocked={!!a.why}
		class:ready={!a.why && !a.on && a.cost !== undefined}
		class:roomy={grid && !dense}
		data-tut={ghost ? undefined : `act:${a.id}`}
		aria-disabled={a.why ? 'true' : undefined}
		aria-pressed={a.on === undefined ? undefined : a.on}
		aria-describedby={a.why && !ghost ? `why-${a.id}` : undefined}
		onclick={() => tap(a)}
		{@attach tooltip(ghost || !a.help ? null : a.why ? `${a.help}\n${a.why}.` : a.help)}
	>
		{#if inMenu}
			<span class="flex items-center gap-2">
				{@render art(a)}
				<span class="text-sm font-semibold whitespace-nowrap">{a.label}</span>
			</span>
		{:else}
			{@render art(a)}
			<span class="name">
				{a.label}{#if a.badge}<span class="badge">{a.badge}</span>{/if}
			</span>
		{/if}
		{#if a.cost !== undefined && costView}
			<span class="cost">{@render costView(a.cost, !grid && !inMenu)}</span>
		{:else if a.note}
			<span class="note">{a.note}</span>
		{/if}
		{#if grid && !dense && !inMenu}
			<span class="short">{a.why ? (a.short ?? '') : ''}</span>
		{/if}
	</button>
	{@render why(a, inMenu, ghost)}
{/snippet}

{#snippet wide(a: ActionItem, ghost = false)}
	<button
		class="act aside"
		class:full={grid}
		class:on={a.on}
		class:blocked={!!a.why}
		data-tut={ghost ? undefined : `act:${a.id}`}
		aria-disabled={a.why ? 'true' : undefined}
		aria-pressed={a.on === undefined ? undefined : a.on}
		aria-expanded={a.opens && grid ? !!a.on : undefined}
		aria-describedby={a.why && !ghost ? `why-${a.id}` : undefined}
		onclick={() => tap(a)}
	>
		{#if a.icon}<Icon name={a.icon} size={grid ? 17 : 18} />{/if}
		<span class="name">{a.label}</span>
		{#if a.note}<span class="note">{a.note}</span>{/if}
		{#if grid && a.opens}<span class="ml-auto flex"><Icon name="chevron" size={14} /></span>{/if}
		{#if grid && a.why && a.short}<span class="ml-auto text-xs text-ink-soft">{a.short}</span>{/if}
	</button>
	{@render why(a, false, ghost)}
{/snippet}

<div class="relative w-full {klass}">
	{#if !grid}
		<!-- every button at its natural width, unseen: what decides how many fit -->
		<div bind:this={ruler} class="ruler" aria-hidden="true" inert>
			{#each tiles as a (a.id)}<span class="flex" data-id={a.id}>
					{@render tile(a, false, true)}
				</span>{/each}
			{#each asides as a (a.id)}<span class="flex" data-id={a.id}>
					{@render wide(a, true)}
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
				<span class="slot">{@render tile(a, false)}</span>
			{/each}
			{#if hidden.length}
				<span class="slot" data-more>
					<button
						class="act"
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
								<span class="relative flex">{@render tile(a, true)}</span>
							{/each}
						</div>
					{/if}
				</span>
			{/if}
			{#if !grid}
				{#each asides as a (a.id)}
					<span class="slot apart">{@render wide(a)}</span>
				{/each}
			{/if}
		</div>
		{#if grid}
			{#each asides as a (a.id)}
				<span class="relative flex">{@render wide(a)}</span>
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
	.slot > .act {
		width: 100%;
	}
	.ruler {
		position: absolute;
		visibility: hidden;
		display: flex;
		gap: 6px;
		pointer-events: none;
		white-space: nowrap;
	}
	.act {
		display: flex;
		/* one height for every tile: the mat never grows */
		height: 3.9rem;
		min-width: 3.9rem;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.1rem;
		border-radius: 0.85rem;
		border: 1px solid var(--line-strong);
		background: var(--surface);
		padding: 0.3rem 0.4rem;
		color: var(--ink);
		box-shadow: 0 1px 0 var(--line);
		transition:
			border-color 0.15s,
			background-color 0.15s;
	}
	.act.roomy {
		height: 6.6rem;
		gap: 0.2rem;
		padding: 0.45rem 0.5rem;
	}
	.act:hover:not(.blocked) {
		border-color: var(--ink-soft);
	}
	.act:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.act.on {
		border-color: var(--accent);
		background: var(--accent-soft);
		box-shadow: 0 0 0 1.5px var(--accent);
	}
	/* something you can buy right now: it stands out from what you can't, and pops as it turns ready */
	.act.ready {
		border: 2px solid var(--accent);
		background: color-mix(in oklab, var(--accent) 22%, var(--surface));
		box-shadow:
			0 0 0 1px color-mix(in oklab, var(--accent) 60%, transparent),
			0 0 18px color-mix(in oklab, var(--accent) 55%, transparent);
	}
	.act.ready:hover {
		border-color: var(--accent);
		background: color-mix(in oklab, var(--accent) 32%, var(--surface));
	}
	@media (prefers-reduced-motion: no-preference) {
		.act.ready {
			animation: ready-in 0.5s cubic-bezier(0.3, 1.5, 0.5, 1);
		}
	}
	@keyframes ready-in {
		40% {
			transform: scale(1.06);
		}
	}
	.act.blocked {
		border-color: var(--line);
		background: var(--surface-2);
		box-shadow: none;
		color: var(--ink-soft);
		cursor: help;
	}
	.act.blocked .art {
		opacity: 0.6;
	}
	.art {
		display: grid;
		height: 1.2rem;
		place-items: center;
	}
	.art > :global(svg) {
		max-height: 100%;
	}
	.roomy .art {
		height: 1.6rem;
	}
	.name {
		display: flex;
		align-items: center;
		gap: 0.25rem;
		font-size: 0.75rem;
		font-weight: 650;
		line-height: 1.1;
		white-space: nowrap;
	}
	.roomy .name {
		font-size: 0.875rem;
	}
	.note {
		font-size: 0.7rem;
		line-height: 1.1;
		white-space: nowrap;
		color: var(--ink-soft);
	}
	.short {
		max-width: 100%;
		overflow: hidden;
		text-overflow: ellipsis;
		height: 0.95rem;
		font-size: 0.7rem;
		line-height: 0.95rem;
		white-space: nowrap;
		color: var(--ink-soft);
	}
	/* Trade: apart from the builds */
	.act.aside {
		min-width: 3.75rem;
	}
	.act.aside.full {
		width: 100%;
		height: 2.9rem;
		flex-direction: row;
		justify-content: flex-start;
		gap: 0.55rem;
		padding: 0 0.9rem;
	}
	.act.aside.full .name {
		font-size: 0.9rem;
	}
	.act.menu {
		width: 100%;
		height: auto;
		min-height: 2.75rem;
		flex-direction: row;
		justify-content: space-between;
		gap: 0.75rem;
		padding: 0.3rem 0.6rem;
	}
	.cost {
		display: flex;
		max-width: 100%;
		align-items: center;
		overflow: hidden;
		white-space: nowrap;
	}
	/* a cost too long for its tile ends in an ellipsis: it never wraps and pushes the icon out */
	.cost > :global(*) {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.dense .act:not(.aside) {
		height: 4.6rem;
		padding-inline: 0.2rem;
	}
	.dense .name {
		text-align: center;
		white-space: normal;
	}
	.dense .cost {
		text-align: center;
		white-space: normal;
	}
	.dense .cost > :global(*) {
		display: -webkit-box;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		line-height: 1.1;
	}
	.badge {
		display: inline-grid;
		min-width: 1.15rem;
		height: 1.15rem;
		place-items: center;
		border-radius: 999px;
		background: var(--accent);
		color: var(--accent-ink);
		font-size: 0.68rem;
		font-weight: 700;
	}
	.why {
		position: absolute;
		bottom: calc(100% + 6px);
		left: 50%;
		z-index: 30;
		translate: -50% 0;
		width: max-content;
		max-width: 14rem;
		border-radius: 0.6rem;
		background: var(--ink);
		padding: 0.35rem 0.6rem;
		color: var(--bg);
		font-size: 0.8rem;
		font-weight: 500;
		line-height: 1.25;
		text-align: center;
		box-shadow: var(--shadow-float);
		pointer-events: none;
	}
	.why.in-menu {
		bottom: auto;
		top: 50%;
		left: auto;
		right: calc(100% + 8px);
		translate: 0 -50%;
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
