<!--
	The profile's Edit tab: what the others see (name, title, motto), the avatar builder, and this
	browser's data (export, import, clear). It all lives in this browser.
-->
<script lang="ts">
	import Avatar from '#lib/design/Avatar.svelte';
	import Icon from '#lib/design/Icon.svelte';
	import Segmented from '#lib/design/Segmented.svelte';
	import {
		AVATAR_COUNTS,
		EMBLEMS,
		PALETTES,
		PATTERNS,
		SHAPES,
		TRIMS,
		encodeAvatar,
		parseAvatar,
		randomAvatar,
		type AvatarParts
	} from '#lib/profile/avatar.js';
	import { titlesFor } from '#lib/profile/achievements.js';
	import { MAX_MOTTO, MAX_NAME, type PublicProfile } from '#lib/profile/clean.js';

	interface Props {
		profile: PublicProfile;
		earned: string[];
		onChange: (change: Partial<PublicProfile>) => void;
		onExport?: () => void;
		onImport?: (file: File) => void;
		onClear?: () => void;
	}
	let { profile, earned, onChange, onExport, onImport, onClear }: Props = $props();

	const parts = $derived(
		parseAvatar(profile.avatar) ?? { shape: 0, palette: 0, pattern: 0, emblem: 0, trim: 0 }
	);
	const rows: { key: keyof AvatarParts; label: string; names: string[] }[] = [
		{ key: 'emblem', label: 'Emblem', names: EMBLEMS.map((e) => e.name) },
		{ key: 'palette', label: 'Colour', names: PALETTES.map((p) => p.name) },
		{ key: 'shape', label: 'Shape', names: SHAPES.map((s) => s.name) },
		{ key: 'pattern', label: 'Pattern', names: PATTERNS },
		{ key: 'trim', label: 'Trim', names: TRIMS }
	];
	let row = $state<keyof AvatarParts>('emblem');
	const active = $derived(rows.find((r) => r.key === row)!);
	const variant = (k: keyof AvatarParts, i: number) => encodeAvatar({ ...parts, [k]: i });

	let name = $state('');
	let motto = $state('');
	$effect.pre(() => {
		name = profile.name;
		motto = profile.motto;
	});
	const titles = $derived(titlesFor(earned));

	let file = $state<HTMLInputElement>();
	let confirmClear = $state(false);
</script>

<div class="grid grid-cols-1 items-start gap-6 xl:grid-cols-2">
	<div class="grid min-w-0 gap-6">
		<section class="panel grid gap-4 p-5" aria-label="Name, title and motto">
			<label class="grid gap-1.5">
				<span class="label">Name</span>
				<input
					class="field"
					maxlength={MAX_NAME}
					autocomplete="nickname"
					bind:value={name}
					onchange={() => onChange({ name })}
					placeholder="What should the table call you?"
				/>
			</label>
			<label class="grid gap-1.5">
				<span class="label">Title</span>
				<select
					class="field"
					value={profile.title}
					onchange={(e) => onChange({ title: e.currentTarget.value })}
				>
					<option value="">No title</option>
					{#each titles as t (t)}<option value={t}>{t}</option>{/each}
				</select>
				<span class="text-sm text-ink-soft">Achievements unlock more titles.</span>
			</label>
			<label class="grid gap-1.5">
				<span class="flex justify-between">
					<span class="label">Motto</span>
					<span class="text-xs text-ink-soft tabular-nums">{motto.length}/{MAX_MOTTO}</span>
				</span>
				<input
					class="field"
					maxlength={MAX_MOTTO}
					bind:value={motto}
					onchange={() => onChange({ motto })}
					placeholder="Never passes the queen"
				/>
			</label>
			<p class="text-sm text-ink-soft">
				The other players see your avatar, name, title, motto and pinned achievements.
			</p>
		</section>

		<section class="panel p-5" aria-labelledby="data-title">
			<h2 id="data-title" class="font-brand text-xl font-extrabold">Your data</h2>
			<p class="mt-1 text-sm text-ink-soft">
				Your profile and games stay in this browser and are never sent to us. Export them to move to
				another device.
			</p>
			<div class="mt-4 flex flex-wrap gap-2">
				<button class="btn-secondary btn-sm h-11" onclick={onExport}>
					<Icon name="download" size={18} /> Export
				</button>
				<button class="btn-secondary btn-sm h-11" onclick={() => file?.click()}>
					<Icon name="upload" size={18} /> Import
				</button>
				<input
					bind:this={file}
					type="file"
					accept="application/json,.json"
					class="hidden"
					onchange={(e) => {
						const f = e.currentTarget.files?.[0];
						if (f) onImport?.(f);
						e.currentTarget.value = '';
					}}
				/>
				{#if confirmClear}
					<button
						class="btn-danger btn-sm h-11"
						onclick={() => {
							confirmClear = false;
							onClear?.();
						}}
					>
						Clear history for good
					</button>
				{:else}
					<button class="btn-ghost btn-sm h-11 text-danger" onclick={() => (confirmClear = true)}>
						<Icon name="trash" size={18} /> Clear history
					</button>
				{/if}
			</div>
		</section>
	</div>

	<section class="panel min-w-0 p-5" aria-labelledby="build-title">
		<div class="flex items-center justify-between gap-3">
			<h2 id="build-title" class="font-brand text-xl font-extrabold">Avatar</h2>
			<button
				class="btn-secondary btn-sm h-11"
				onclick={() => onChange({ avatar: randomAvatar() })}
			>
				<Icon name="shuffle" size={18} /> Shuffle
			</button>
		</div>
		<Segmented
			class="mt-4"
			options={rows.map((r) => ({ value: r.key, label: r.label }))}
			bind:value={row}
			label="Avatar part"
		/>
		<ul
			class="mt-4 grid grid-cols-[repeat(auto-fill,minmax(4rem,1fr))] gap-1.5"
			aria-label={active.label}
		>
			{#each { length: AVATAR_COUNTS[active.key] } as _, i (i)}
				<li>
					<button
						class="option"
						aria-pressed={parts[active.key] === i}
						aria-label="{active.label}: {active.names[i]}"
						title={active.names[i]}
						onclick={() => onChange({ avatar: variant(active.key, i) })}
					>
						<Avatar code={variant(active.key, i)} size={46} />
					</button>
				</li>
			{/each}
		</ul>
	</section>
</div>

<style>
	.option {
		display: grid;
		place-items: center;
		width: 100%;
		aspect-ratio: 1;
		border: 2px solid transparent;
		border-radius: 0.5rem;
		transition: background-color 0.15s;
	}
	.option:hover {
		background: var(--surface-2);
	}
	.option[aria-pressed='true'] {
		border-color: var(--rule);
		background: var(--ochre-soft);
		box-shadow: 2px 2px 0 var(--shadow-ink);
	}
</style>
