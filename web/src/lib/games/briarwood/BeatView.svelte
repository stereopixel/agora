<!--
	The card over the woods for the beat now playing (`beats.ts`): a battle's dice, hits and
	losses, or a line about what just happened.
-->
<script lang="ts">
	import BeatCard from '#lib/design/table/BeatCard.svelte';
	import type { PublicView } from '#lib/engine/briarwood.js';
	import type { Beat, Loss } from './beats.js';
	import { FACTION_NAME, FACTION_SHORT, ITEM_NAME, cardOf, questOf } from './data.js';
	import ItemGlyph from './ItemGlyph.svelte';

	interface Props {
		beat: Beat;
		ms: number;
		pub: PublicView;
		name: (seat: number) => string;
	}
	let { beat, ms, pub, name }: Props = $props();

	const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
	const lost = (l: Loss) =>
		`${FACTION_SHORT[l.faction]} lose ${[
			l.warriors ? plural(l.warriors, 'warrior') : '',
			...l.buildings,
			...l.tokens
		]
			.filter(Boolean)
			.join(', ')}`;
	/** Why more fell than the dice dealt (R4.3.5): a lord, no defenders, or a battle card. */
	const extraHits = (b: Extract<Beat, { kind: 'battle' }>): string[] => {
		if (b.attacker === null || b.defender === null) return [];
		const theirs = pub.players[b.defender]?.faction;
		const fell = b.losses
			.filter((l) => l.faction === theirs)
			.reduce((n, l) => n + l.warriors + l.buildings.length + l.tokens.length, 0);
		if (pub.players[b.attacker]?.faction === 'eyrie' && pub.eyrie?.lord === 'marshal')
			return ['Marshal: the attacker deals 1 extra hit'];
		return fell > b.hits[0] ? ['Extra hit: an undefended glade or a battle card'] : [];
	};
	const words = $derived.by((): { title: string; lines: string[] } => {
		switch (beat.kind) {
			case 'battle':
				return {
					title: beat.glade === null ? 'Battle' : `Battle in glade ${beat.glade + 1}`,
					lines: [...extraHits(beat), ...beat.losses.map(lost)]
				};
			case 'ambush':
				return beat.foiled
					? { title: 'Ambush foiled', lines: [`${name(beat.seat)} saw it coming`] }
					: { title: 'Ambush!', lines: [`${name(beat.seat)} strikes first`] };
			case 'uprising':
				return {
					title: `Uprising in glade ${beat.glade + 1}`,
					lines: [`${name(beat.seat)} clears it and raises a den`]
				};
			case 'explored':
				return {
					title: `A ruin in glade ${beat.glade + 1}`,
					lines: [
						beat.item
							? `${name(beat.seat)} finds a ${ITEM_NAME[beat.item].toLowerCase()}`
							: `${name(beat.seat)} finds nothing`
					]
				};
			case 'quest':
				return {
					title: questOf(beat.face)?.name ?? 'A quest',
					lines: [`${name(beat.seat)} completed the quest`]
				};
			case 'disgraced':
				return {
					title: `${name(beat.seat)} is disgraced`,
					lines: [`A point lost per Bird card (${beat.lost}), never below 0`, 'The Edict is purged']
				};
			case 'dominance':
				return {
					title: cardOf(beat.face)?.name ?? 'Dominance',
					lines: [
						`${name(beat.seat)} scores no more`,
						'Wins if the goal is met at the start of their Dawn'
					]
				};
			case 'coalition':
				return {
					title: 'A coalition',
					lines: [`${name(beat.seat)} now wins if ${name(beat.partner)} does`]
				};
			case 'regard':
				return {
					title: beat.standing === 'hostile' ? 'Turned hostile' : 'A new ally',
					lines: [
						beat.standing === 'hostile'
							? `The ${FACTION_SHORT[beat.faction]} now hunt the Vagabond`
							: `The ${FACTION_SHORT[beat.faction]} fight beside the Vagabond`
					]
				};
			case 'crafted':
				return {
					title: cardOf(beat.face)?.name ?? 'A card',
					lines: [`${name(beat.seat)} crafted it`]
				};
			case 'turn': {
				const f = pub.players[beat.seat]?.faction;
				return {
					title: `${name(beat.seat)}’s turn`,
					lines: f ? [FACTION_NAME[f]] : []
				};
			}
			case 'forfeit':
				return {
					title: 'A false claim',
					lines: [`${name(beat.seat)} held a card they denied, and forfeits`]
				};
		}
	});
	const sides = $derived(
		beat.kind === 'battle'
			? [beat.attacker, beat.defender].map((seat, k) => ({
					seat,
					role: k ? 'Defender' : 'Attacker',
					hits: beat.kind === 'battle' ? beat.hits[k] : 0,
					die: beat.kind === 'battle' ? beat.dice : [0, 0]
				}))
			: []
	);
	const factionOf = (seat: number) => {
		const f = pub.players[seat]?.faction;
		return f ? FACTION_SHORT[f] : name(seat);
	};
</script>

<BeatCard {ms}>
	{#snippet children(still)}
		<p class="text-center font-semibold">{words.title}</p>
		{#if beat.kind === 'battle'}
			<div class="flex gap-3">
				{#each beat.dice as d, i (i)}
					<span
						class="die flex size-12 items-center justify-center rounded-lg text-2xl font-bold tabular-nums"
						class:tumble={!still}
						style:--turn={i ? -1 : 1}
					>
						{d}
					</span>
				{/each}
			</div>
			<div class="flex gap-5">
				{#each sides as s (s.role)}
					<p class="flex flex-col items-center text-xs">
						<span class="flex items-center gap-1 font-semibold">
							{#if s.seat !== null}
								<span class="dot" style:background="var(--seat-{s.seat % 8})"></span>
							{/if}
							{s.seat === null ? s.role : factionOf(s.seat)}
						</span>
						<span class="text-ink-soft tabular-nums">{plural(s.hits, 'hit')} rolled</span>
					</p>
				{/each}
			</div>
		{:else if beat.kind === 'explored' && beat.item}
			<ItemGlyph item={beat.item} size={32} />
		{/if}
		{#each words.lines as line (line)}
			<p class="text-center text-sm text-ink-soft">{line}</p>
		{/each}
	{/snippet}
</BeatCard>

<style>
	.die {
		background: var(--bw-card);
		color: var(--bw-card-ink);
		box-shadow: var(--shadow-card, 0 1px 2px rgb(0 0 0 / 0.3));
	}
	.tumble {
		animation: tumble 0.5s ease-out both;
	}
	.dot {
		width: 0.6rem;
		height: 0.6rem;
		border-radius: 999px;
	}
	@keyframes tumble {
		0% {
			transform: rotate(calc(var(--turn) * 200deg)) scale(0.4);
		}
	}
</style>
