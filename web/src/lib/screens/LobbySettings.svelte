<!--
	Live table setup card inside the lobby: the host edits player count, options, expansions,
	scenarios, and room access (private/password, lock); guests see a crisp read-only summary of
	the active rules.
-->
<script lang="ts">
	import Icon from '#lib/design/Icon.svelte';
	import ModeTag from '#lib/design/ModeTag.svelte';
	import Segmented from '#lib/design/Segmented.svelte';
	import Switch from '#lib/design/Switch.svelte';
	import {
		choicesWith,
		choiceOf,
		expansionLabel,
		expansionsOf,
		gameTime,
		seatsOf,
		withExpansions,
		type ExpansionChoice,
		type GameExpansion,
		type GameInfo,
		type GameOption,
		type OptionValue
	} from '#lib/engine/index.js';
	import { makePassword } from '#lib/net/room-code.js';
	import { MAX_PASSWORD } from '#lib/protocol/messages.js';

	interface Props {
		info: GameInfo;
		seats: number;
		config: Record<string, unknown>;
		isHost: boolean;
		practice?: boolean;
		/** Seated human players: seats cannot shrink below this count. */
		humanCount?: number;
		/** Online table privacy & lock (host only). */
		isPrivate?: boolean;
		password?: string | null;
		locked?: boolean;
		rulesUrl?: string;
		onRules?: () => void;
		onConfigure?: (next: { seats?: number; config?: Record<string, unknown> }) => void;
		onPassword?: (password: string | null) => void;
		onLock?: (on: boolean) => void;
	}
	let {
		info,
		seats,
		config,
		isHost,
		practice = false,
		humanCount = 1,
		isPrivate = false,
		password = null,
		locked = false,
		rulesUrl,
		onRules,
		onConfigure,
		onPassword,
		onLock
	}: Props = $props();

	const expansions = $derived(info.expansions ?? []);
	const activeExpansions = $derived(expansionsOf(info, config));
	const activeIds = $derived(activeExpansions.map((x) => x.id));

	const range = $derived(seatsOf(info, config));
	const sizes = $derived(
		range[0] !== range[1]
			? Array.from({ length: range[1] - range[0] + 1 }, (_, i) => range[0] + i)
			: []
	);

	const visibleOptions = $derived(
		info.options.filter(
			(o) => (!o.needs || activeIds.includes(o.needs)) && (!o.seatsOnly || o.seatsOnly === seats)
		)
	);

	/** Tracks whether a scenario picker with many choices (e.g. Tidewild) is expanded. */
	let openScenarios = $state<Record<string, boolean>>({});
	let pwDraft = $state('');
	$effect(() => {
		pwDraft = password ?? '';
	});

	function cleanConfig(
		nextConfig: Record<string, unknown>,
		onList: string[]
	): Record<string, unknown> {
		const out: Record<string, unknown> = { ...nextConfig };
		for (const o of info.options) {
			if (o.needs && !onList.includes(o.needs)) {
				out[o.key] = info.defaultConfig[o.key];
				continue;
			}
			const chosen = o.choices.find((c) => c.value === out[o.key]);
			if (!chosen || (chosen.needs && !onList.includes(chosen.needs))) {
				out[o.key] = info.defaultConfig[o.key];
			}
		}
		return out;
	}

	function setOption(o: GameOption, value: OptionValue) {
		const nextConfig = cleanConfig({ ...config, [o.key]: value }, activeIds);
		const [min, max] = seatsOf(info, nextConfig);
		const nextSeats = Math.min(max, Math.max(min, humanCount, seats));
		onConfigure?.({ config: nextConfig, seats: nextSeats });
	}

	function toggleExpansion(x: GameExpansion) {
		const onMap: Record<string, unknown> = {};
		for (const cur of activeExpansions) {
			if (cur.id === x.id) continue;
			onMap[cur.id] = config[cur.id];
		}
		if (!activeIds.includes(x.id)) {
			onMap[x.id] = x.choices ? (choicesWith(x, [...activeIds, x.id])[0]?.id ?? true) : true;
		}
		const withExps = withExpansions(info, config, onMap);
		const nextIds = expansionsOf(info, withExps).map((e) => e.id);
		const nextConfig = cleanConfig(withExps, nextIds);
		const [min, max] = seatsOf(info, nextConfig);
		// Cannot turn off an expansion if it would shrink max seats below currently seated humans.
		if (humanCount > max) return;
		const nextSeats = Math.min(max, Math.max(min, humanCount, seats));
		onConfigure?.({ config: nextConfig, seats: nextSeats });
	}

	function pickScenario(x: GameExpansion, id: string) {
		const nextConfig = { ...config, [x.id]: id };
		onConfigure?.({ config: nextConfig });
		openScenarios = { ...openScenarios, [x.id]: false };
	}

	function offWhy(c: ExpansionChoice): string | null {
		const clash = expansions.filter((o) => activeIds.includes(o.id) && c.without?.includes(o.id));
		return clash.length ? `Not with ${clash.map((o) => o.name).join(' or ')}` : null;
	}

	function optionHint(o: GameOption, shown: GameOption['choices']): string | null {
		const active = shown.find((c) => c.value === config[o.key]) ?? shown[0];
		return active?.hint ?? o.help ?? null;
	}

	function togglePrivate(on: boolean) {
		if (!on) {
			onPassword?.(null);
			return;
		}
		const next = pwDraft.trim() || makePassword();
		pwDraft = next;
		onPassword?.(next);
	}

	const hasAnyControls = $derived(
		sizes.length > 0 || visibleOptions.length > 0 || expansions.length > 0
	);
</script>

<section class="panel p-5 sm:p-6" aria-labelledby="setup-title">
	<div class="flex items-center justify-between gap-2">
		<h2 id="setup-title" class="font-brand text-lg font-bold">
			{isHost ? 'Table setup' : 'Table rules'}
		</h2>
		{#if !isHost}
			<span class="rounded-full bg-surface-2 px-2.5 py-0.5 text-xs font-medium text-ink-soft">
				Host controlled
			</span>
		{/if}
	</div>

	{#if isHost}
		<div class="mt-4 space-y-5">
			{#if !hasAnyControls && practice}
				<p class="text-sm leading-relaxed text-ink-soft">
					{info.name} uses standard {seats}-player rules — no extra options needed. Ready whenever
					you are.
				</p>
			{/if}

			{#if sizes.length}
				<div>
					<div class="mb-2 flex items-baseline justify-between gap-2">
						<span class="label">Players</span>
						{#if humanCount > range[0]}
							<span class="text-xs text-ink-soft">Min {humanCount} ({humanCount} seated)</span>
						{/if}
					</div>
					<Segmented
						options={sizes.map((n) => ({
							value: n,
							label: String(n),
							disabled: n < humanCount
						}))}
						value={seats}
						label="Players"
						onchange={(v) => onConfigure?.({ seats: v })}
					/>
				</div>
			{/if}

			{#each visibleOptions as o (o.key)}
				{@const shown = o.choices.filter((c) => !c.needs || activeIds.includes(c.needs))}
				{@const hint = optionHint(o, shown)}
				<div>
					<span class="label mb-2 block">{o.label}</span>
					<Segmented
						options={shown.map((c, i) => ({ value: i, label: c.label }))}
						value={Math.max(
							0,
							shown.findIndex((c) => c.value === config[o.key])
						)}
						label={o.label}
						onchange={(i) => setOption(o, shown[i].value)}
					/>
					{#if hint}
						<p class="mt-1.5 text-xs leading-relaxed text-ink-soft">{hint}</p>
					{/if}
				</div>
			{/each}

			{#if expansions.length}
				<fieldset class="space-y-3">
					<legend class="label mb-2 block">Expansions</legend>
					<div class="grid gap-2.5">
						{#each expansions as x (x.id)}
							{@const checked = activeIds.includes(x.id)}
							{@const canUncheck =
								!checked ||
								humanCount <=
									seatsOf(
										info,
										withExpansions(
											info,
											config,
											Object.fromEntries(
												activeExpansions
													.filter((e) => e.id !== x.id)
													.map((e) => [e.id, config[e.id]])
											)
										)
									)[1]}
							<label class="exp-card" class:on={checked} class:locked={!canUncheck}>
								<input
									type="checkbox"
									class="sr-only"
									{checked}
									disabled={!canUncheck}
									onchange={() => toggleExpansion(x)}
								/>
								<span class="flex items-center gap-2.5">
									<span class="box" aria-hidden="true">
										<Icon name="check" size={12} />
									</span>
									<span class="font-semibold text-ink">{x.name}</span>
									<span class="exp-pill">Expansion</span>
									{#if !canUncheck}
										<span class="ml-auto text-xs text-ink-soft">
											Needed for {humanCount} players
										</span>
									{/if}
								</span>
								<span class="mt-1.5 block pl-6.5 text-xs leading-relaxed text-ink-soft">
									{x.blurb}
								</span>
							</label>

							{#if checked && x.choices}
								{@const picked =
									choiceOf(x, config) ?? choicesWith(x, activeIds)[0] ?? x.choices[0]}
								{@const expanded = !!openScenarios[x.id]}
								<div class="rounded-xl border border-line bg-surface-2/60 p-3">
									<div class="flex items-center justify-between gap-2">
										<div class="min-w-0">
											<span class="text-xs font-medium text-ink-soft">{x.name} scenario</span>
											<p class="flex flex-wrap items-center gap-2 font-semibold text-ink">
												<span>{picked.name}</span>
												{#if picked.tag}
													<span class="tag">{picked.tag(activeIds)}</span>
												{/if}
											</p>
										</div>
										<button
											type="button"
											class="btn-secondary btn-sm h-11 shrink-0"
											aria-expanded={expanded}
											onclick={() => (openScenarios = { ...openScenarios, [x.id]: !expanded })}
										>
											{expanded ? 'Done' : 'Change'}
										</button>
									</div>
									<p class="mt-1 text-xs leading-relaxed text-ink-soft">{picked.blurb}</p>

									{#if expanded}
										<div
											class="mt-3 grid gap-2 border-t border-line pt-3 sm:grid-cols-2"
											role="radiogroup"
											aria-label="{x.name} scenarios"
										>
											{#each x.choices as c (c.id)}
												{@const why = offWhy(c)}
												{@const isPicked = picked.id === c.id}
												<button
													type="button"
													role="radio"
													aria-checked={isPicked}
													disabled={!!why}
													class="scenario-btn"
													class:on={isPicked}
													onclick={() => pickScenario(x, c.id)}
												>
													<span class="flex items-center justify-between gap-1.5">
														<span class="font-semibold text-ink">{c.name}</span>
														{#if why}
															<span class="text-[0.7rem] text-ink-soft">{why}</span>
														{:else if c.tag}
															<span class="text-[0.7rem] font-medium text-ink-soft">
																{c.tag(activeIds)}
															</span>
														{/if}
													</span>
													<span class="mt-0.5 block text-xs leading-snug text-ink-soft">
														{c.blurb}
													</span>
												</button>
											{/each}
										</div>
									{/if}
								</div>
							{/if}
						{/each}
					</div>
				</fieldset>
			{/if}

			{#if !practice && (onPassword || onLock)}
				<div class="space-y-2 border-t border-line pt-4">
					<span class="label block">Room access</span>
					{#if onPassword}
						<div>
							<Switch
								checked={isPrivate}
								label="Private table"
								hint="Require a password for newcomers joining with just the code."
								onchange={togglePrivate}
							/>
							{#if isPrivate}
								<div class="mt-2.5 flex items-center gap-2">
									<label class="sr-only" for="lobby-password">Table password</label>
									<input
										id="lobby-password"
										class="field h-11 flex-1 font-mono text-sm"
										maxlength={MAX_PASSWORD}
										autocomplete="off"
										spellcheck="false"
										bind:value={pwDraft}
										onblur={() => {
											const clean = pwDraft.trim();
											if (clean) onPassword?.(clean);
											else pwDraft = password ?? '';
										}}
										onkeydown={(e) => {
											if (e.key === 'Enter') {
												e.preventDefault();
												const clean = pwDraft.trim();
												if (clean) onPassword?.(clean);
											}
										}}
									/>
									<button
										type="button"
										class="btn-secondary btn-sm h-11 shrink-0"
										onclick={() => {
											const next = makePassword();
											pwDraft = next;
											onPassword?.(next);
										}}
									>
										<Icon name="refresh" size={16} /> New
									</button>
								</div>
								<p class="mt-1.5 text-xs text-ink-soft">
									Invite links and QR codes include the password automatically.
								</p>
							{/if}
						</div>
					{/if}
					{#if onLock}
						<Switch
							checked={locked}
							label="Lock table"
							hint="Pause new arrivals. Players already seated can still reconnect."
							onchange={onLock}
						/>
					{/if}
				</div>
			{/if}
		</div>
	{:else}
		<!-- Guest read-only rules summary -->
		<div class="mt-4 space-y-4">
			<p class="text-[0.9375rem] leading-relaxed text-ink-soft">{info.blurb}</p>

			<dl class="divide-y divide-line rounded-xl border border-line bg-surface-2/40 text-sm">
				<div class="flex items-center justify-between gap-3 px-3.5 py-2.5">
					<dt class="text-ink-soft">Players</dt>
					<dd class="font-semibold text-ink">{seats}</dd>
				</div>
				<div class="flex items-center justify-between gap-3 px-3.5 py-2.5">
					<dt class="text-ink-soft">Play time</dt>
					<dd class="font-semibold text-ink">{gameTime(info.minutes)}</dd>
				</div>
				{#each visibleOptions as o (o.key)}
					{@const choice = o.choices.find((c) => c.value === config[o.key]) ?? o.choices[0]}
					{#if choice}
						<div class="flex items-center justify-between gap-3 px-3.5 py-2.5">
							<dt class="text-ink-soft">{o.label}</dt>
							<dd class="font-semibold text-ink">{choice.label}</dd>
						</div>
					{/if}
				{/each}
			</dl>

			{#if activeExpansions.length}
				<div>
					<p class="label mb-2">Active expansions</p>
					<div class="flex flex-wrap gap-1.5">
						{#each activeExpansions as x (x.id)}
							<ModeTag name={expansionLabel(x, config)} />
						{/each}
					</div>
				</div>
			{/if}

			{#if onRules}
				<button type="button" class="btn-secondary w-full" onclick={onRules}>
					<Icon name="book" size={18} /> How to play {info.name}
				</button>
			{:else if rulesUrl}
				<a href={rulesUrl} target="_blank" rel="noopener" class="btn-secondary w-full">
					<Icon name="book" size={18} /> How to play {info.name}
				</a>
			{/if}
		</div>
	{/if}
</section>

<style>
	.exp-card {
		display: block;
		cursor: pointer;
		border-radius: 0.875rem;
		border: 1px solid var(--line);
		background: var(--surface);
		padding: 0.75rem 0.9rem;
		transition:
			border-color 0.15s,
			box-shadow 0.15s;
	}
	.exp-card:hover:not(.locked) {
		border-color: var(--line-strong);
	}
	.exp-card.on {
		border-color: var(--accent);
		box-shadow: 0 0 0 1px var(--accent);
	}
	.exp-card.locked {
		cursor: not-allowed;
	}
	.exp-card:has(input:focus-visible) {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.box {
		display: grid;
		width: 1.125rem;
		height: 1.125rem;
		flex: none;
		place-items: center;
		border-radius: 0.35rem;
		border: 1.5px solid var(--line-strong);
		color: transparent;
		transition:
			background 0.15s,
			border-color 0.15s;
	}
	.exp-card.on .box {
		border-color: var(--accent);
		background: var(--accent);
		color: var(--accent-ink);
	}
	.exp-pill {
		border-radius: 999px;
		background: var(--expansion-soft);
		padding: 0.1rem 0.45rem;
		color: var(--expansion-ink);
		font-size: 0.65rem;
		font-weight: 700;
		letter-spacing: 0.04em;
		text-transform: uppercase;
	}
	.scenario-btn {
		display: block;
		min-height: 2.75rem;
		width: 100%;
		cursor: pointer;
		border-radius: 0.75rem;
		border: 1px solid var(--line);
		background: var(--surface);
		padding: 0.6rem 0.75rem;
		text-align: left;
		transition:
			border-color 0.15s,
			box-shadow 0.15s;
	}
	.scenario-btn:hover:not(:disabled) {
		border-color: var(--line-strong);
	}
	.scenario-btn.on {
		border-color: var(--accent);
		box-shadow: 0 0 0 1px var(--accent);
	}
	.scenario-btn:disabled {
		cursor: not-allowed;
		border-style: dashed;
		opacity: 0.65;
	}
</style>
