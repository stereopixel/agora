<!--
	The profile's Achievements: overall progress, then every achievement by game (the ones across
	games first), earned ones leading. Pin up to MAX_PINS with the star; the others see them on your
	player card.
-->
<script lang="ts">
	import Icon from '#lib/design/Icon.svelte';
	import ModeTag from '#lib/design/ModeTag.svelte';
	import type { GameId } from '#lib/engine/index.js';
	import { ACHIEVEMENTS } from '#lib/profile/achievements.js';
	import { MAX_PINS } from '#lib/profile/clean.js';

	interface Props {
		games: { id: GameId; name: string; expansions?: { id: string; name: string }[] }[];
		earned: string[];
		pins: string[];
		onPins: (pins: string[]) => void;
	}
	let { games, earned, pins, onPins }: Props = $props();

	/** Across games first, then each game's own, as the shelf has them. */
	const groups = $derived(
		[{ id: null, name: 'Across the shelf' }, ...games]
			.map((g) => ({
				id: g.id,
				name: g.name,
				list: ACHIEVEMENTS.filter((a) => a.game === g.id).sort(
					(a, b) => +earned.includes(b.id) - +earned.includes(a.id)
				)
			}))
			.filter((g) => g.list.length)
	);
	const have = (list: typeof ACHIEVEMENTS) => list.filter((a) => earned.includes(a.id)).length;
	const share = $derived(ACHIEVEMENTS.length ? earned.length / ACHIEVEMENTS.length : 0);
	const expansionName = (game: string, id: string) =>
		games.find((g) => g.id === game)?.expansions?.find((x) => x.id === id)?.name ?? id;

	function toggle(id: string) {
		onPins(pins.includes(id) ? pins.filter((p) => p !== id) : [...pins, id].slice(-MAX_PINS));
	}
</script>

<section aria-labelledby="ach-title">
	<div class="flex flex-wrap items-end justify-between gap-3">
		<div>
			<h2 id="ach-title" class="font-brand text-2xl font-extrabold">Achievements</h2>
			<p class="mt-1 max-w-xl text-sm text-ink-soft">
				Earned in games with other people played to the end. Pin up to {MAX_PINS} with the star: the others
				see them on your player card.
			</p>
		</div>
		<p class="text-sm text-ink-soft tabular-nums">
			<span class="font-brand text-3xl font-extrabold text-ink">{earned.length}</span>
			of {ACHIEVEMENTS.length}
		</p>
	</div>
	<div
		class="mt-3 h-4 overflow-hidden rounded border-2 border-rule bg-surface"
		role="progressbar"
		aria-label="Achievements earned"
		aria-valuemin={0}
		aria-valuemax={ACHIEVEMENTS.length}
		aria-valuenow={earned.length}
	>
		<div class="h-full bg-accent" style="width: {share * 100}%"></div>
	</div>

	{#each groups as g (g.id)}
		<h3 class="mt-8 flex items-baseline justify-between gap-3 border-b-2 border-rule pb-1.5">
			<span class="font-brand text-xl font-extrabold">{g.name}</span>
			<span class="stamp">{have(g.list)} of {g.list.length}</span>
		</h3>
		<ul class="mt-3 grid gap-3 md:grid-cols-2">
			{#each g.list as a (a.id)}
				{@const has = earned.includes(a.id)}
				{@const pinned = pins.includes(a.id)}
				<li class="ach" class:has>
					<span class="medal"><Icon name={a.icon} size={18} /></span>
					<span class="min-w-0 flex-1">
						<span class="flex flex-wrap items-center gap-1.5 font-medium">
							{a.name}
							{#if a.game && a.expansion}<ModeTag name={expansionName(a.game, a.expansion)} />{/if}
						</span>
						<span class="block text-sm text-ink-soft">
							{a.how}
						</span>
					</span>
					{#if has}
						<button
							class="pin"
							aria-pressed={pinned}
							aria-label="{pinned ? 'Unpin' : 'Pin'} {a.name}"
							title={pinned ? 'Pinned' : 'Pin to your card'}
							onclick={() => toggle(a.id)}
						>
							<Icon name="star" size={18} />
						</button>
					{:else}
						<Icon name="lock" size={16} class="mt-1 text-ink-faint" />
					{/if}
				</li>
			{/each}
		</ul>
	{/each}
</section>

<style>
	.ach {
		display: flex;
		align-items: flex-start;
		gap: 0.75rem;
		padding: 0.75rem;
		border-radius: 0.5rem;
		border: 2px dashed var(--line-strong);
		color: var(--ink-soft);
	}
	.ach.has {
		border: 2px solid var(--rule);
		background: var(--surface);
		color: var(--ink);
		box-shadow: 3px 3px 0 var(--shadow-ink);
	}
	.medal {
		display: grid;
		place-items: center;
		flex-shrink: 0;
		width: 2.5rem;
		height: 2.5rem;
		border-radius: 0.375rem;
		background: var(--surface-2);
	}
	.has .medal {
		border: 2px solid var(--rule);
		background: var(--ochre-soft);
		color: var(--ink);
	}
	.pin {
		display: grid;
		place-items: center;
		width: 2.75rem;
		height: 2.75rem;
		margin: -0.25rem -0.25rem 0 0;
		border-radius: 0.375rem;
		color: var(--ink-soft);
	}
	.pin:hover {
		background: var(--surface-2);
	}
	.pin[aria-pressed='true'] {
		color: var(--accent);
	}
	.pin[aria-pressed='true'] :global(svg) {
		fill: currentColor;
	}
</style>
