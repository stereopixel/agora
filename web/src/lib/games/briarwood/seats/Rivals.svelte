<!--
	The other seats: delegates to shared `RivalsList` (compact `SeatPanel` with faction `Holdings`
	in the desktop rail, or mini `OpponentMat` strip over the board on phones).
	The faction name opens that seat's card.
-->
<script lang="ts">
	import RivalsList, { type RivalEntry } from '#lib/design/table/RivalsList.svelte';
	import { seatPanel } from './panel.js';
	import { ART, portraitOf } from '../px.js';
	import type { DeltaPulse } from '#lib/design/table/Delta.svelte';
	import type { Action, PrivateView, PublicView } from '#lib/engine/briarwood.js';
	import type { GameTable } from '../../table.svelte.js';
	import { FACTION_NAME, FACTION_SHORT } from '../data.js';
	import { eventText } from '../eventText.logic.js';
	import Holdings from '../Holdings.svelte';
	import { matFor } from '../mat.js';
	import type { Planner } from '../turn/planner.svelte.js';

	interface Props {
		watch: GameTable<PublicView, PrivateView, Action>;
		p: Planner;
		variant: 'rail' | 'strip';
		pulse: (seat: number) => DeltaPulse | null;
		onvisit: (seat: number) => void;
	}
	let { watch, p, variant, pulse, onvisit }: Props = $props();
	const pub = $derived(p.pub);
	const others = $derived(pub ? pub.players.map((_, s) => s).filter((s) => s !== p.me) : []);
	const factionOf = (s: number) => pub?.players[s]?.faction ?? null;
	const online = (s: number) => watch.isBot(s) || watch.online(s);

	const lastEvent = (s: number): string | null => {
		const e = [...(pub?.events ?? [])]
			.reverse()
			.find((x) => 'seat' in x && x.seat === s && x.type !== 'turn' && x.type !== 'drew');
		return e ? eventText(e, watch.name) : null;
	};

	const rivals = $derived<RivalEntry[]>(
		!pub
			? []
			: others.map((s) => {
					const f = factionOf(s);
					const mat = matFor(pub, s);
					return {
						seat: s,
						name: watch.name(s),
						mat,
						panel: seatPanel(mat),
						avatar: watch.avatar(s),
						profile: watch.publicProfile(s),
						portrait: f ? ART.href(portraitOf(f)) : null,
						faction: f ? FACTION_NAME[f] : undefined,
						onfaction: f ? () => onvisit(s) : undefined,
						status: f ? FACTION_SHORT[f] : null,
						bot: watch.isBot(s),
						online: online(s),
						turn: watch.waiting.includes(s) && pub.phase.type !== 'over',
						last: lastEvent(s),
						pulse: pulse(s),
						tut: `seat:${s}`,
						onclick: () => onvisit(s)
					};
				})
	);
</script>

<RivalsList {variant} {rivals} railShow={false} class={variant === 'strip' ? 'bw-strip' : ''}>
	{#snippet extra(r)}
		{#if pub}
			<Holdings {pub} seat={r.seat} me={p.me} compact pile={p.pile} edictPlan={p.edictPlan} />
		{/if}
	{/snippet}
</RivalsList>

<style>
	/* wide enough for a phone tile to name its faction; the strip scrolls */
	:global(.bw-strip .mini) {
		min-width: 11.75rem;
		max-width: 13rem;
	}
</style>
