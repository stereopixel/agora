<!--
	Opening a table, in one sheet: the game (if there's a choice), its expansions (cards to turn on,
	any number together: an expansion is the same game with more rules, not another game), its
	settings and your name. "Open table" gives a code to share; "Practice" plays the same game
	against bots right here. With `purpose="practice"` the same sheet sets up a practice table:
	the game, its expansions and its settings, without the name or the privacy a shared table
	needs.
-->
<script lang="ts" module>
	export interface HostGame {
		id: string;
		name: string;
		seats: [number, number];
		defaultSeats?: number;
		time: string;
		options: GameOption[];
		defaultConfig: Record<string, unknown>;
		expansions?: GameExpansion[];
		seatCap?: (config: Record<string, unknown>) => number;
	}

	/** What the host chose: the game's settings, and `true` for each expansion on. */
	export type HostConfig = Record<string, number | string | boolean>;
</script>

<script lang="ts">
	import { MAX_NAME } from '#lib/profile/clean.js';
	import { MAX_PASSWORD } from '#lib/protocol/messages.js';
	import {
		choicesWith,
		seatRange,
		capSeats,
		type ExpansionChoice,
		type GameExpansion,
		type GameOption,
		type OptionValue
	} from '#lib/engine/index.js';
	import Icon from '#lib/design/Icon.svelte';
	import Segmented from '#lib/design/Segmented.svelte';
	import Sheet from '#lib/design/Sheet.svelte';
	import Switch from '#lib/design/Switch.svelte';
	import { makePassword } from '#lib/net/room-code.js';

	interface Props {
		open: boolean;
		games: HostGame[];
		/** Preselected game. */
		game?: string;
		/** Expansions turned on to start with (from an expansion's rules page). */
		expansions?: string[];
		name: string;
		/** `seats`: the table size, for games that take a range; `password`: a private table's. */
		onOpen: (
			game: string,
			config: HostConfig,
			name: string,
			seats: number,
			password: string | null
		) => void;
		onPractice: (game: string, config: HostConfig, name: string, seats: number) => void;
		/** `practice`: the sheet sets up a table against bots instead of one to share. */
		purpose?: 'host' | 'practice';
	}
	let {
		open = $bindable(),
		games,
		game: initial,
		expansions: initialOn = [],
		name: initialName,
		onOpen,
		onPractice,
		purpose = 'host'
	}: Props = $props();
	const practice = $derived(purpose === 'practice');

	let chosen = $state('');
	let on = $state<string[]>([]);
	/** The scenario picked for each expansion that has them. */
	let picks = $state<Record<string, string>>({});
	let settings = $state<Record<string, OptionValue>>({});
	let name = $state('');
	let size = $state<number | null>(null);
	let privateTable = $state(false);
	let password = $state('');
	$effect(() => {
		if (open) {
			chosen = initial ?? games[0]?.id ?? '';
			on = [...initialOn];
			picks = {};
			name = initialName;
			settings = {};
			size = null;
			privateTable = false;
			password = makePassword();
		}
	});
	const game = $derived(games.find((g) => g.id === chosen) ?? games[0]);
	const expansions = $derived(game?.expansions ?? []);
	const chosenOn = $derived(expansions.filter((x) => on.includes(x.id)));
	const config = $derived<HostConfig>({
		...Object.fromEntries(
			(game?.options ?? []).map((o) => [
				o.key,
				o.needs && !on.includes(o.needs)
					? (game.defaultConfig[o.key] as OptionValue)
					: allowed(o, settings[o.key] ?? (game.defaultConfig[o.key] as OptionValue))
			])
		),
		// The base game leaves them all out: its config is what it always was.
		...Object.fromEntries(chosenOn.map((x) => [x.id, x.choices ? pickOf(x) : true]))
	});
	/** The table sizes the game takes with these expansions. */
	const range = $derived(
		game ? capSeats(game, config, seatRange(game, chosenOn)) : ([4, 4] as [number, number])
	);
	const sizes = $derived(
		range[0] !== range[1]
			? Array.from({ length: range[1] - range[0] + 1 }, (_, i) => range[0] + i)
			: []
	);
	const seats = $derived(
		Math.min(range[1], Math.max(range[0], size ?? game?.defaultSeats ?? range[1]))
	);
	/** `v` if its choice may be played with the expansions on, else the option's default. */
	function allowed(o: NonNullable<typeof game>['options'][number], v: OptionValue): OptionValue {
		const c = o.choices.find((x) => x.value === v);
		return c?.needs && !on.includes(c.needs) ? (game.defaultConfig[o.key] as OptionValue) : v;
	}
	/** The scenario picked for `x`, or the first that may be played beside the others on. */
	function pickOf(x: GameExpansion): string {
		const ok = choicesWith(x, on);
		return (ok.find((c) => c.id === picks[x.id]) ?? ok[0] ?? x.choices![0]).id;
	}
	/** "Not with Ashfleet": why a scenario is off, or null. */
	function offWhy(c: ExpansionChoice): string | null {
		const clash = expansions.filter((o) => on.includes(o.id) && c.without?.includes(o.id));
		return clash.length ? `Not with ${clash.map((o) => o.name).join(' or ')}` : null;
	}
	const players = (s: [number, number]) =>
		s[0] === s[1] ? `${s[0]} players` : `${s[0]}–${s[1]} players`;
</script>

<Sheet
	bind:open
	title={practice ? 'Practice against bots' : 'Host a table'}
	lead={practice
		? 'You and bots, right here. Nothing goes online.'
		: "You'll get a code to share. Empty seats can be filled with bots."}
>
	{#if game}
		<form
			class="space-y-6"
			onsubmit={(e) => {
				e.preventDefault();
				if (practice) {
					onPractice(game.id, config, name, seats);
					return;
				}
				onOpen(
					game.id,
					config,
					name,
					seats,
					privateTable && password.trim() ? password.trim() : null
				);
			}}
		>
			{#if games.length > 1}
				<div>
					<span class="label mb-2 block">Game</span>
					<!-- names stay whole: they wrap onto rows rather than share one -->
					<div class="grid grid-cols-2 gap-1.5 sm:grid-cols-3" role="radiogroup" aria-label="Game">
						{#each games as g (g.id)}
							<button
								type="button"
								role="radio"
								aria-checked={g.id === chosen}
								class="btn-secondary h-11 px-2 text-sm aria-checked:border-accent aria-checked:bg-accent/15"
								onclick={() => (chosen = g.id)}
							>
								{g.name}
							</button>
						{/each}
					</div>
				</div>
			{:else}
				<div class="flex items-center gap-3 rounded-xl bg-surface-2 px-3.5 py-3">
					<span
						class="grid size-9 place-items-center rounded-lg text-white"
						style="background: var(--game-{game.id})"
					>
						<Icon name="cards" size={18} />
					</span>
					<div class="min-w-0">
						<p class="font-semibold">{game.name}</p>
						<p class="text-sm text-ink-soft">{players(game.seats)} · {game.time}</p>
					</div>
				</div>
			{/if}

			{#if expansions.length}
				<fieldset>
					<legend class="label mb-2 block">Expansions</legend>
					<div class="grid gap-2 {expansions.length > 1 ? 'sm:grid-cols-2' : ''}">
						{#each expansions as x (x.id)}
							{@const checked = on.includes(x.id)}
							<label class="option" class:on={checked}>
								<input
									type="checkbox"
									name="expansion"
									class="sr-only"
									value={x.id}
									{checked}
									onchange={() => (on = checked ? on.filter((id) => id !== x.id) : [...on, x.id])}
								/>
								<span class="flex items-center gap-2">
									<span class="box" aria-hidden="true">
										<Icon name="check" size={12} />
									</span>
									<span class="font-semibold">{x.name}</span>
									<span class="tag">Expansion</span>
								</span>
								<span class="mt-1 block text-sm leading-snug text-ink-soft">{x.blurb}</span>
							</label>
						{/each}
					</div>
					{#if !chosenOn.length}
						<p class="mt-2 text-sm text-ink-soft">None on: the base game.</p>
					{/if}
				</fieldset>
				{#each chosenOn.filter((x) => x.choices) as x (x.id)}
					{@const pick = pickOf(x)}
					<fieldset>
						<legend class="label mb-2 block">{x.name} scenario</legend>
						<div class="grid gap-2 sm:grid-cols-2">
							{#each x.choices ?? [] as c (c.id)}
								{@const why = offWhy(c)}
								<label class="option" class:on={pick === c.id} class:off={!!why}>
									<input
										type="radio"
										name="{x.id}-scenario"
										class="sr-only"
										value={c.id}
										checked={pick === c.id}
										disabled={!!why}
										onchange={() => (picks = { ...picks, [x.id]: c.id })}
									/>
									<span class="flex items-center gap-2">
										<span class="radio" aria-hidden="true"></span>
										<span class="font-semibold">{c.name}</span>
										{#if why}<span class="ml-auto text-xs text-ink-soft">{why}</span>{/if}
									</span>
									<span class="mt-1 block text-sm leading-snug text-ink-soft">{c.blurb}</span>
								</label>
							{/each}
						</div>
					</fieldset>
				{/each}
			{/if}

			{#if sizes.length}
				<div>
					<span class="label mb-2 block">Players</span>
					<Segmented
						options={sizes.map((n) => ({ value: n, label: String(n) }))}
						value={seats}
						label="Players"
						onchange={(v) => (size = v)}
					/>
				</div>
			{/if}

			{#each game.options.filter((o) => !o.needs || on.includes(o.needs)) as o (o.key)}
				{@const shown = o.choices.filter((c) => !c.needs || on.includes(c.needs))}
				<div>
					<span class="label mb-2 block">{o.label}</span>
					<!-- by index: Segmented takes strings and numbers, an option may be a switch -->
					<Segmented
						options={shown.map((c, i) => ({ value: i, label: c.label }))}
						value={Math.max(
							0,
							shown.findIndex((c) => c.value === config[o.key])
						)}
						label={o.label}
						onchange={(i) => (settings = { ...settings, [o.key]: shown[i].value })}
					/>
					{#if o.help}<p class="mt-1.5 text-xs text-ink-soft">{o.help}</p>{/if}
				</div>
			{/each}

			{#if !practice}
				<label class="block">
					<span class="label mb-2 block">Your name</span>
					<input
						class="field"
						placeholder="What should the table call you?"
						maxlength={MAX_NAME}
						autocomplete="nickname"
						bind:value={name}
					/>
				</label>

				<div>
					<Switch
						bind:checked={privateTable}
						label="Private table"
						hint="Only people with your invite link, or the code and password, can sit down."
					/>
					{#if privateTable}
						<label class="mt-3 block">
							<span class="label mb-2 block">Password</span>
							<input
								class="field font-mono"
								maxlength={MAX_PASSWORD}
								autocomplete="off"
								spellcheck="false"
								required
								bind:value={password}
							/>
							<span class="mt-1.5 block text-xs text-ink-soft">
								Your invite link already carries it; tell it to anyone joining with just the code.
							</span>
						</label>
					{/if}
				</div>
			{/if}

			<div class="flex flex-col gap-2 pt-1">
				{#if practice}
					<button class="btn-primary btn-lg" type="submit">
						<Icon name="bot" size={18} /> Start practice
					</button>
				{:else}
					<button class="btn-primary btn-lg" type="submit">
						Open table <Icon name="arrow-right" size={18} />
					</button>
					<button
						class="btn-ghost"
						type="button"
						onclick={() => onPractice(game.id, config, name, seats)}
					>
						<Icon name="bot" size={18} /> Practice against bots instead
					</button>
				{/if}
			</div>
		</form>
	{/if}
</Sheet>

<style>
	.option {
		display: block;
		cursor: pointer;
		border-radius: 0.875rem;
		border: 1px solid var(--line);
		background: var(--surface);
		padding: 0.7rem 0.85rem;
	}
	.option:hover {
		border-color: var(--line-strong);
	}
	/* Not playable beside the expansions on: kept readable (the reason is in it), just inert. */
	.option.off {
		cursor: not-allowed;
		border-style: dashed;
		background: transparent;
	}
	.option.on {
		border-color: var(--accent);
		box-shadow: 0 0 0 1px var(--accent);
	}
	.option:has(input:focus-visible) {
		outline: 2px solid var(--focus, var(--accent));
		outline-offset: 2px;
	}
	.box {
		display: grid;
		width: 1rem;
		height: 1rem;
		flex: none;
		place-items: center;
		border-radius: 0.3rem;
		border: 1.5px solid var(--line-strong);
		color: transparent;
	}
	.radio {
		width: 1rem;
		height: 1rem;
		flex: none;
		border-radius: 999px;
		border: 1.5px solid var(--line-strong);
	}
	.option.on .radio {
		border: 5px solid var(--accent);
	}
	.option.on .box {
		border-color: var(--accent);
		background: var(--accent);
		color: var(--accent-ink);
	}
	.tag {
		border-radius: 999px;
		background: var(--expansion-soft);
		padding: 0.05rem 0.45rem;
		color: var(--expansion-ink);
		font-size: 0.65rem;
		font-weight: 700;
		letter-spacing: 0.04em;
		text-transform: uppercase;
	}
</style>
