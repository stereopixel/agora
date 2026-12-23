<!--
	The frame every game sits in: a slim top bar (back asks before leaving: walking away silently
	leaves the others waiting), and under it the game's own layout (`design/table/TableFrame.svelte`,
	docs/ui-standard.md). The game's panels (the log) and the rules open over it from header buttons.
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
		/** How to play: the rulebook's Learn page. */
		rules: Snippet;
		/** The game's quick reference: the rulebook's Play page, beside Learn (`rules`). */
		reference: Snippet;
		/** The game's picture beside the rulebook's title. */
		crest?: Snippet;
		/** The expansions the table plays ("Ashfleet"), tagged next to the title. */
		expansions?: string[];
		/** The table's theme (`design/themes.ts`); none is the site's own look. `?theme=<id>` in the
		 * address previews another. */
		theme?: TableTheme;
		/** Where the game stands ("Year 2 of 6 · Trading"), centred in the header. */
		phase?: Snippet;
	}
	let {
		title,
		subtitle,
		code = true,
		panels,
		panel,
		children,
		onLeave,
		practice = false,
		over = false,
		home = '/',
		rules,
		reference,
		crest,
		expansions = [],
		theme,
		phase
	}: Props = $props();
	// dev only: `?theme=<id>` wears a theme as if owned, as `?skin=` does for tiles
	const worn = $derived(
		import.meta.env.DEV && page.url.searchParams.has('theme')
			? themeById(page.url.searchParams.get('theme'))
			: theme
	);
	const themed = $derived(themeStyle(worn));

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
	class="zine-table flex h-dvh flex-col overflow-hidden bg-bg text-ink {worn ? 'table-theme' : ''}"
	style={themed || undefined}
>
	<header
		class="shell-head flex h-14 shrink-0 items-center gap-1 px-2 pt-[env(safe-area-inset-top)] sm:px-3"
		data-region="top"
	>
		<button class="btn-icon" onclick={exit} aria-label="Leave the table" title="Leave the table">
			<Icon name="back" size={22} />
		</button>
		<div class="flex min-w-0 items-center gap-1.5">
			<h1 class="shrink-0 font-brand text-lg font-extrabold">{title}</h1>
			{#if expansions.length > 1}
				<span class="flex sm:hidden">
					<ModeTag name="+{expansions.length}" label={expansions.join(' + ')} />
				</span>
			{/if}
			<span class="flex gap-1.5 {expansions.length > 1 ? 'max-sm:hidden' : ''}">
				{#each expansions as x (x)}<ModeTag name={x} compact />{/each}
			</span>
			<span
				class="truncate text-sm text-ink-soft {code ? 'font-mono tracking-wider' : ''} {phase
					? 'max-sm:hidden'
					: ''}"
			>
				{subtitle}
			</span>
		</div>
		{#if phase}
			<div class="mx-auto flex min-w-0 justify-center px-2">{@render phase()}</div>
		{/if}
		<nav class="{phase ? '' : 'ml-auto'} flex items-center" aria-label="Table">
			{#each panels as p (p.id)}
				<button
					class="head-btn inline-flex {many ? 'max-sm:hidden' : ''}"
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
			<button
				class="head-btn inline-flex"
				onclick={() => (reading = true)}
				title="The quick reference and the rules"
			>
				<Icon name="book" size={20} />
				<span class="max-md:sr-only">Play · Learn</span>
			</button>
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

	<div class="flex min-h-0 flex-1 flex-col select-none">{@render children()}</div>
</div>

<Sheet bind:open={sheet} title={current?.label ?? ''} variant="center">
	{@render tabs()}
	<div class="mt-3" role="tabpanel">{@render panel(current?.id ?? '')}</div>
</Sheet>

<Settings bind:open={settings} />

<!-- the rulebook sits outside the table's box: give it the table's theme (its `--rule-*` page) -->
<div class="contents" style={themed || undefined}>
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
