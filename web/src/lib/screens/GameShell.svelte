<!--
	The frame every game sits in. A slim top bar (back asks before leaving: walking away silently
	leaves the others waiting), the game's table as the stage, and the game's panels (players,
	scores, log): a rail beside the table on wide screens, a sheet on smaller ones. The game draws
	the stage.
-->
<script lang="ts" module>
	import type { IconName } from '#lib/design/Icon.svelte';
	export interface ShellPanel {
		id: string;
		label: string;
		icon: IconName;
	}
</script>

<script lang="ts">
	import { beforeNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import { themeById, themeStyle, type TableTheme } from '#lib/design/themes.js';
	import type { Snippet } from 'svelte';
	import Icon from '#lib/design/Icon.svelte';
	import type { LeaveMode } from '#lib/games/registry.js';
	import Segmented from '#lib/design/Segmented.svelte';
	import Settings from '#lib/design/Settings.svelte';
	import Sheet from '#lib/design/Sheet.svelte';
	import RulesReader from '#lib/design/RulesReader.svelte';
	import Rulebook from '#lib/design/Rulebook.svelte';
	import ModeTag from '#lib/design/ModeTag.svelte';

	interface Props {
		title: string;
		/** Next to the title: the table code, or "Practice". */
		subtitle: string;
		/** Whether `subtitle` is a table code (shown in mono). */
		code?: boolean;
		panels: ShellPanel[];
		/** One panel's content. */
		panel: Snippet<[string]>;
		children: Snippet;
		onLeave: (mode: LeaveMode) => void;
		/** You and bots: leaving either keeps the game or ends it. */
		practice?: boolean;
		/** Leaving needs no confirmation once the game is over. */
		over?: boolean;
		home?: string;
		/** How to play: a header button opens it in a sheet. */
		rules?: Snippet;
		/**
		 * The game's quick reference (the turn, what scores): with it the header's one button opens
		 * the `Rulebook` on two pages, Play (this) and Learn (`rules`), and there is no `aid`.
		 */
		reference?: Snippet;
		/** Open `rules` in the `Rulebook` frame (search, pictures) rather than the plain reader. */
		rulebook?: boolean;
		/** The game's picture beside the rulebook's title. */
		crest?: Snippet;
		/**
		 * The game's player aid (costs, income tables): a Summary panel after the game's own,
		 * so nobody has to open the rules for a number.
		 */
		aid?: Snippet;
		/** Width of the rail on wide screens (default `w-80`). */
		railClass?: string;
		/**
		 * `false`: no rail at any width, for a board that grows all game (Marchwall): the panels
		 * open in a sheet from header buttons, as on phones, and the board takes the width.
		 */
		rail?: boolean;
		/**
		 * `false`: the rail holds only `side` (the other players), and the panels (log, players)
		 * open in the sheet from header buttons at every width, as with `rail={false}`.
		 */
		railPanels?: boolean;
		/** The header button and tab for `aid` (default "Summary"). */
		aidLabel?: string;
		/** The expansions the table plays ("Ashfleet"), tagged next to the title. */
		expansions?: string[];
		/**
		 * The other players' mats: on wide screens they fill the rail beside the board, above the
		 * panels. (Below that the game draws them as a strip above its board.)
		 */
		side?: Snippet;
		/**
		 * Your mat as a column left of the board (`PlayerMat placement="side"`): pass it only
		 * while `sideMat` matches (wide landscape windows); the game draws it below the board
		 * otherwise.
		 */
		mine?: Snippet;
		/** Width of that column (default `w-[22rem]`). */
		mineClass?: string;
		/**
		 * `plate`: the M16 table frame, dark wood with its own ink in light and dark (every panel,
		 * sheet and button in it reads on it). `zine`: a table refit to the site's zine
		 * (`zine-table` in app.css): its plates are paper cards ruled in ink, and the painted board
		 * stays as it is.
		 */
		tone?: 'plate' | 'zine';
		/**
		 * The table theme on a `plate` table (`design/themes.ts`); Smoke by default. `?theme=<id>`
		 * in the address previews another.
		 */
		theme?: TableTheme;
		/**
		 * `frame`: the refit layout (`design/table/TableFrame.svelte`, `docs/ui-standard.md`). The
		 * game draws every region itself, so there is no rail, `side` or `mine`: the panels open in
		 * the sheet from header buttons at every width.
		 */
		layout?: 'rail' | 'frame';
		/** `frame`: where the game stands ("Year 2 of 6 · Trading"), centred in the header. */
		phase?: Snippet;
	}
	let {
		title,
		subtitle,
		code = true,
		panels: own,
		panel: ownPanel,
		children,
		onLeave,
		practice = false,
		over = false,
		home = '/',
		rules,
		reference,
		rulebook = false,
		crest,
		aid,
		railClass = 'w-80',
		rail = true,
		railPanels = false,
		aidLabel = 'Summary',
		expansions = [],
		side,
		mine,
		mineClass = 'w-[22rem]',
		tone,
		theme,
		layout = 'rail',
		phase
	}: Props = $props();
	const framed = $derived(layout === 'frame');
	const themed = $derived(
		tone
			? themeStyle(
					page.url.searchParams.has('theme')
						? themeById(page.url.searchParams.get('theme'))
						: (theme ?? themeById(null))
				)
			: ''
	);

	let sheet = $state(false);
	let tab = $state('');
	let leaving = $state(false);
	/** A choice was made: the page is on its way out. */
	let gone = $state(false);
	function choose(mode: LeaveMode) {
		gone = true;
		onLeave(mode);
	}
	let settings = $state(false);
	let reading = $state(false);
	let bookPage = $state('play');
	const bookTitle = $derived(expansions.length ? `${title} · ${expansions.join(' + ')}` : title);

	const AID = 'aid';
	const panels = $derived<ShellPanel[]>(
		aid ? [...own, { id: AID, label: aidLabel, icon: 'info' }] : own
	);
	/** Phones show one header button per panel, or one "more" button when that's too many. */
	const many = $derived(panels.length > 2);

	const current = $derived(panels.find((p) => p.id === tab) ?? panels[0]);

	function show(id: string) {
		tab = id;
		sheet = true;
	}
	function exit() {
		if (over) location.href = home;
		else leaving = true;
	}
	// The browser's back button asks too, except when it only steps off a shallow entry an open
	// overlay pushed (the rulebook's, which closing the book also takes off).
	beforeNavigate((nav) => {
		const shallow = (page.state as { rulebook?: boolean }).rulebook === true;
		if (nav.type === 'popstate' && !over && !shallow) {
			nav.cancel();
			leaving = true;
		}
	});
</script>

{#snippet panel(id: string)}
	{#if id === AID && aid}{@render aid()}{:else}{@render ownPanel(id)}{/if}
{/snippet}

{#snippet tabs()}
	{#if panels.length > 1}
		<Segmented
			options={panels.map((p) => ({ value: p.id, label: p.label, icon: p.icon }))}
			bind:value={() => current?.id ?? '', (v) => (tab = v)}
			kind="tabs"
			label="Panels"
		/>
	{/if}
{/snippet}

<div
	class="flex h-dvh flex-col overflow-hidden bg-bg {tone === 'plate'
		? 'plate-ink text-ink'
		: tone === 'zine'
			? 'zine-table text-ink'
			: ''}"
	style={themed || undefined}
>
	<header
		class="shell-head flex h-14 shrink-0 items-center gap-1 px-2 pt-[env(safe-area-inset-top)] sm:px-3"
		data-region="top"
	>
		<button class="btn-icon" onclick={exit} aria-label="Leave the table" title="Leave the table">
			<Icon name="back" size={22} />
		</button>
		<p class="flex min-w-0 items-center gap-1.5">
			<span
				class="shrink-0 {tone === 'zine' ? 'font-brand text-lg font-extrabold' : 'font-semibold'}"
			>
				{title}
			</span>
			{#if expansions.length > 1}
				<span class="flex sm:hidden">
					<ModeTag name="+{expansions.length}" label={expansions.join(' + ')} />
				</span>
			{/if}
			<span class="flex gap-1.5 {expansions.length > 1 ? 'max-sm:hidden' : ''}">
				{#each expansions as x (x)}<ModeTag name={x} compact />{/each}
			</span>
			<span
				class="truncate text-sm text-ink-soft {code ? 'font-mono tracking-wider' : ''} {framed &&
				phase
					? 'max-sm:hidden'
					: ''}"
			>
				{subtitle}
			</span>
		</p>
		{#if framed && phase}
			<div class="mx-auto flex min-w-0 justify-center px-2">{@render phase()}</div>
		{/if}
		<nav class="{framed && phase ? '' : 'ml-auto'} flex items-center" aria-label="Table">
			{#each panels as p (p.id)}
				<button
					class="head-btn inline-flex {rail && railPanels && !framed ? 'lg:hidden' : ''} {many
						? 'max-sm:hidden'
						: ''}"
					onclick={() => show(p.id)}
					title={p.label}
				>
					<Icon name={p.icon} size={20} />
					<span class="max-md:sr-only">{p.label}</span>
				</button>
			{/each}
			{#if many}
				<button
					class="head-btn inline-flex sm:hidden"
					onclick={() => show(current?.id ?? panels[0].id)}
					title="Table details"
				>
					<Icon name="list" size={20} />
					<span>Details</span>
				</button>
			{/if}
			{#if rules && reference}
				<button
					class="head-btn inline-flex"
					onclick={() => (reading = true)}
					title="The quick reference and the rules"
				>
					<Icon name="book" size={20} />
					<span class="max-md:sr-only">Play · Learn</span>
				</button>
			{:else if rules}
				<button class="head-btn inline-flex" onclick={() => (reading = true)} title="How to play">
					<Icon name="book" size={20} />
					<span class="max-xl:sr-only">Rules</span>
				</button>
			{/if}
			<button
				class="btn-icon"
				onclick={() => (settings = true)}
				aria-label="Settings"
				title="Settings"
			>
				<Icon name="settings" size={20} />
			</button>
		</nav>
	</header>

	{#if framed}
		<div class="flex min-h-0 flex-1 flex-col select-none">{@render children()}</div>
	{:else}
		<div class="flex min-h-0 flex-1">
			{#if mine}
				<!-- your side of the table, left of the board -->
				<div class="{mineClass} flex shrink-0 flex-col px-2 lg:px-3">{@render mine()}</div>
			{/if}
			<div
				class="table-surface relative flex min-w-0 flex-1 flex-col overflow-hidden select-none lg:mb-3 lg:rounded-3xl {mine
					? ''
					: 'lg:ml-3'} {rail && (side || railPanels) ? '' : 'lg:mr-3'}"
			>
				{@render children()}
			</div>
			{#if !rail || (!side && !railPanels)}
				<!-- no rail: the log and panels open in the centered overlay from the header -->
			{:else if side}
				<!-- the other players' side of the table, then the panels if enabled -->
				<aside
					class="hidden {railClass} shrink-0 flex-col overflow-y-auto px-3 pb-3 lg:flex"
					aria-label="The other players"
				>
					<div class="flex flex-col gap-2">{@render side()}</div>
					{#if railPanels}
						<div class="sticky top-0 z-10 mt-4 bg-bg pt-1 pb-3">{@render tabs()}</div>
						<div class="px-1" role="tabpanel">{@render panel(current?.id ?? '')}</div>
					{/if}
				</aside>
			{:else}
				<aside
					class="hidden {railClass} shrink-0 flex-col px-3 pb-3 lg:flex"
					aria-label="Table details"
				>
					{@render tabs()}
					<div class="mt-3 min-h-0 flex-1 overflow-y-auto px-1" role="tabpanel">
						{@render panel(current?.id ?? '')}
					</div>
				</aside>
			{/if}
		</div>
	{/if}
</div>

<Sheet bind:open={sheet} title={current?.label ?? ''} variant="center">
	{@render tabs()}
	<div class="mt-3" role="tabpanel">{@render panel(current?.id ?? '')}</div>
</Sheet>

<Settings bind:open={settings} />

<!-- the rulebook sits outside the table's box: give it the table's theme (its `--rule-*` page) -->
<div class="contents" style={themed || undefined}>
	{#if rules && reference}
		<Rulebook
			bind:open={reading}
			bind:page={bookPage}
			game={bookTitle}
			kicker="How to play"
			{crest}
			pages={[
				{ id: 'play', label: 'Play', body: reference },
				{ id: 'learn', label: 'Learn', body: rules }
			]}
		/>
	{:else if rules && rulebook}
		<Rulebook bind:open={reading} game={bookTitle} {crest}>{@render rules()}</Rulebook>
	{:else if rules}
		<RulesReader bind:open={reading} game={bookTitle}>
			{@render rules()}
		</RulesReader>
	{/if}
</div>

<Sheet
	bind:open={leaving}
	title="Leave the table?"
	lead={practice
		? 'Save this practice game to carry on later, or end it for good.'
		: 'The others are still playing. A bot can take your seat so they can finish, but your cards stop being secret: anyone could read them.'}
>
	<div class="flex flex-col gap-2">
		<button class="btn-primary" disabled={gone} onclick={() => choose(practice ? 'save' : 'bot')}>
			{#if practice}
				Save and leave
			{:else}
				<Icon name="bot" size={18} /> Leave, a bot takes my seat
			{/if}
		</button>
		<button class="btn-secondary text-danger" disabled={gone} onclick={() => choose('end')}>
			{practice ? 'End game' : 'End the game for everyone'}
		</button>
		<button class="btn-ghost" disabled={gone} onclick={() => (leaving = false)}>Stay</button>
	</div>
	{#if !practice}<p class="mt-3 text-sm text-ink-soft">Ending the game counts as a forfeit.</p>{/if}
</Sheet>

<style>
	.head-btn {
		min-width: 2.75rem;
		height: 2.75rem;
		align-items: center;
		justify-content: center;
		gap: 0.35rem;
		border-radius: 0.75rem;
		padding-inline: 0.55rem;
		color: var(--ink);
		font-size: 0.875rem;
		font-weight: 550;
	}
	.head-btn:hover {
		background: var(--surface-2);
	}
	.head-btn:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 1px;
	}
	@media (max-height: 540px) {
		.shell-head {
			height: 2.5rem;
		}
		.head-btn {
			min-width: 2.25rem;
			height: 2.25rem;
		}
	}
</style>
