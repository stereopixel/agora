<!--
	Every sound, to audition: the shared `ui` pack and each game's own, with the gain, pan and rate
	a game may give a cue, and short scenes that play what a game's own mapping (`sounds.ts`) makes
	of some events. Sound plays only if it is on in Settings.
-->
<script lang="ts">
	import { sfx } from '#lib/audio/browser.svelte.js';
	import { CLIMB, countUp, outcomeCue, throttle, voiceOf, type Cue } from '#lib/audio/cue.js';
	import { UI_SOUNDS } from '#lib/audio/ids.js';
	import type { Event } from '#lib/engine/emberholm.js';
	import type { Event as BwEvent } from '#lib/engine/briarwood.js';
	import { BRIARWOOD_SOUNDS } from '#lib/games/briarwood/sound-ids.js';
	import { DRIFTWAKE_SOUNDS } from '#lib/games/driftwake/sound-ids.js';
	import { eventCue as bwEventCue } from '#lib/games/briarwood/sounds.js';
	import { EMBERHOLM_SOUNDS } from '#lib/games/emberholm/sound-ids.js';
	import { eventCues } from '#lib/games/emberholm/sounds.js';
	import { QUAYSIDE_SOUNDS } from '#lib/games/quayside/sound-ids.js';
	import { COUNT as QS_COUNT } from '#lib/games/quayside/story.js';
	import { cuesFor as qsCues, type Heard } from '#lib/games/quayside/sounds.js';
	import { prefs } from '#lib/prefs.svelte.js';

	const packs: { pack: string; ids: readonly string[] }[] = [
		{ pack: 'ui', ids: UI_SOUNDS },
		{ pack: 'emberholm', ids: EMBERHOLM_SOUNDS },
		{ pack: 'quayside', ids: QUAYSIDE_SOUNDS },
		{ pack: 'briarwood', ids: BRIARWOOD_SOUNDS },
		{ pack: 'driftwake', ids: DRIFTWAKE_SOUNDS }
	];
	const player = sfx();
	let ready = $state(false);
	$effect(() => {
		void Promise.all(packs.map((p) => player.load(p.pack))).then(() => (ready = true));
	});

	let gain = $state(1);
	let pan = $state(0);
	let rate = $state(1);

	const hear = (id: string) => {
		void player.unlock();
		player.play({ id, gain, pan, rate });
	};

	// Seat 0 is you, at a four-player table.
	const ME = 0;
	const SEATS = 4;
	const bwCues = (events: BwEvent[]) => events.flatMap((e) => bwEventCue(e, ME, SEATS) ?? []);
	const woods: BwEvent[] = [
		{ type: 'battle', glade: 3, attacker: 1, defender: ME },
		{ type: 'rolled', dice: [3, 1], attacker: 2, defender: 1 }
	];
	const scenes: { name: string; note: string; cues: () => Cue[] }[] = [
		{
			name: 'Briarwood: the others march and build',
			note: 'Boots, mallets and a card laid on the Edict, left to right.',
			cues: () =>
				bwCues([
					{ type: 'moved', seat: 1, from: 0, to: 1, count: 2 },
					{ type: 'placed', seat: 2, glade: 1, building: 'mill', token: null, warriors: 0 },
					{ type: 'edict', seat: 3, faces: [1] }
				]).map((c, i) => ({ ...c, delay: i * 0.45 }))
		},
		{
			name: 'Briarwood: you are attacked',
			note: 'The horn, then steel.',
			cues: () => bwCues(woods).map((c, i) => ({ ...c, delay: i * 1.4 }))
		},
		{
			name: 'Your roll and production',
			note: 'Dice, then five goods land one by one up the scale, and the bell of a good haul.',
			cues: () => [
				{ id: 'dice.roll' },
				...CLIMB.slice(0, 5).map((step, i) => ({
					id: 'emberholm.goods',
					rate: 2 ** (step / 12),
					gap: 0,
					delay: 1.9 + i * 0.17
				})),
				{ id: 'emberholm.haul', delay: 2.7 }
			]
		},
		{
			name: 'Others build',
			note: 'A road, a settlement and a city by three seats: quieter, left to right.',
			cues: () =>
				eventCues(
					[
						{ type: 'built', seat: 1, piece: 'road', at: 1 },
						{ type: 'built', seat: 2, piece: 'settlement', at: 2 },
						{ type: 'built', seat: 3, piece: 'city', at: 3 }
					] as Event[],
					ME,
					SEATS
				)
		},
		{
			name: 'Robber and a theft from you',
			note: 'The stone, then a card taken, from the thief’s side.',
			cues: () => [
				...eventCues([{ type: 'robber', seat: 3, hex: 4 }], ME, SEATS),
				{ id: 'emberholm.steal', delay: 0.9, ...voiceOf(3, ME, SEATS) }
			]
		},
		{
			name: 'Ashfleet: the fleet nears',
			note: 'The horn at step 1, then at step 5.',
			cues: () => [
				...eventCues([{ type: 'ash', event: { type: 'fleet', step: 1 } }], ME, SEATS),
				...eventCues([{ type: 'ash', event: { type: 'fleet', step: 5 } }], ME, SEATS).map((c) => ({
					...c,
					delay: 1.5
				}))
			]
		},
		{
			name: 'Ashfleet: your guard and a metropolis',
			note: 'Palisade, guard raised, an improvement, a metropolis.',
			cues: () =>
				eventCues(
					[
						{ type: 'ash', event: { type: 'palisade', seat: ME, at: 1 } },
						{ type: 'ash', event: { type: 'raised', seat: ME, at: 2 } },
						{ type: 'ash', event: { type: 'improved', seat: ME, track: 'trade', level: 3 } },
						{ type: 'ash', event: { type: 'metropolis', seat: ME, track: 'trade', at: 4 } }
					] as Event[],
					ME,
					SEATS
				).map((c, i) => ({ ...c, delay: i * 0.7 }))
		},
		{
			name: 'Tidewild: a voyage',
			note: 'A ship launched, mist lifts, landfall, the corsair.',
			cues: () =>
				eventCues(
					[
						{ type: 'tide', event: { type: 'ship', seat: ME, at: 1 } },
						{
							type: 'tide',
							event: { type: 'revealed', seat: ME, hex: 2, terrain: 'forest', token: 6 }
						},
						{ type: 'tide', event: { type: 'landfall', seat: ME, at: 3, points: 1 } },
						{ type: 'tide', event: { type: 'corsair', seat: 2, hex: 5 } }
					] as Event[],
					ME,
					SEATS
				).map((c, i) => ({ ...c, delay: i * 0.8 }))
		},
		{
			name: 'The end',
			note: 'You win; then someone else does.',
			cues: () => [outcomeCue(true), { ...outcomeCue(false), delay: 2 }]
		}
	];
	const qs = (o: Partial<Heard> = {}): Heard => ({
		seats: SEATS,
		year: 0,
		lots: [],
		shops: Array(SEATS).fill(0),
		offers: [],
		deals: [],
		outcome: null,
		...o
	});
	const quaysideScenes: typeof scenes = [
		{
			name: 'Builds open',
			note: 'The shops appear together, yours land one by one, a business grows, another completes.',
			cues: () => [
				{ id: 'quayside.reveal' },
				...[0.25, 0.65].map((delay) => ({ id: 'quayside.build', delay })),
				{ id: 'quayside.grow', delay: 1.2 },
				{ id: 'quayside.done', delay: 1.9 }
			]
		},
		{
			name: 'Trading',
			note: 'An offer arrives, one is turned down, a deal goes through.',
			cues: () => [
				{ id: 'quayside.offer' },
				{ id: 'quayside.refused', delay: 1.1 },
				{ id: 'quayside.deal', delay: 2.4 }
			]
		},
		{
			name: 'A year pays',
			note: 'The harbour bell, then a 60k business and a 200k one counting up (the big one ends on the till).',
			cues: () => [
				...qsCues(qs(), qs({ year: 1 }), ME),
				...countUp(60_000, QS_COUNT).map((t) => ({ ...t.cue, delay: 1.4 + t.at / 1000 })),
				...countUp(200_000, QS_COUNT).map((t) => ({ ...t.cue, delay: 2.4 + t.at / 1000 }))
			]
		}
	];
	const playScene = (cues: Cue[]) => {
		void player.unlock();
		// a scene is built to be heard whole, so it skips the burst cap but keeps its own order
		player.playAll(cues.length > 3 ? cues : throttle(cues));
	};
</script>

<div class="mt-4 max-w-3xl space-y-6" data-sound-board>
	{#if !prefs.sound}
		<p class="rounded-lg bg-surface-2 p-3 text-sm text-ink-soft" role="status">
			Sound is off in Settings, so nothing plays here.
		</p>
	{:else if !ready}
		<p class="text-sm text-ink-soft" role="status">Loading sounds…</p>
	{/if}

	<div class="grid gap-1 sm:grid-cols-3">
		<label class="flex min-h-11 items-center gap-2 text-sm text-ink-soft">
			<span class="w-10">Gain</span>
			<input
				type="range"
				min="0"
				max="1"
				step="0.05"
				bind:value={gain}
				class="flex-1 accent-[var(--accent)]"
			/>
		</label>
		<label class="flex min-h-11 items-center gap-2 text-sm text-ink-soft">
			<span class="w-10">Pan</span>
			<input
				type="range"
				min="-1"
				max="1"
				step="0.1"
				bind:value={pan}
				class="flex-1 accent-[var(--accent)]"
			/>
		</label>
		<label class="flex min-h-11 items-center gap-2 text-sm text-ink-soft">
			<span class="w-10">Rate</span>
			<input
				type="range"
				min="0.5"
				max="1.5"
				step="0.05"
				bind:value={rate}
				class="flex-1 accent-[var(--accent)]"
			/>
		</label>
	</div>

	{#each packs as { pack, ids } (pack)}
		<div>
			<h3 class="label mb-2">{pack} pack</h3>
			<div class="flex flex-wrap gap-2">
				{#each ids as id (id)}
					<button class="btn-secondary" onclick={() => hear(id)}>{id}</button>
				{/each}
			</div>
		</div>
	{/each}

	{#each [{ name: 'Emberholm', list: scenes }, { name: 'Quayside', list: quaysideScenes }] as g (g.name)}
		<div>
			<h3 class="label mb-2">{g.name} scenes</h3>
			<ul class="space-y-2">
				{#each g.list as s (s.name)}
					<li class="flex items-center gap-3">
						<button class="btn-secondary shrink-0" onclick={() => playScene(s.cues())}>
							Play<span class="sr-only"> {s.name}</span>
						</button>
						<span class="text-sm">
							<b class="font-medium">{s.name}.</b> <span class="text-ink-soft">{s.note}</span>
						</span>
					</li>
				{/each}
			</ul>
		</div>
	{/each}
</div>
