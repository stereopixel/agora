<!--
	The others (M16): delegates to shared `RivalsList` (compact `SeatPanel` in the desktop rail,
	mini `OpponentMat` strip over the board on phones). Tap any rival to inspect their ship.
-->
<script lang="ts">
	import RivalsList, { type RivalEntry } from '#lib/design/table/RivalsList.svelte';
	import { panelOf } from '#lib/design/table/panel.js';
	import type { Action, PrivateView, PublicView } from '#lib/engine/driftwake.js';
	import type { GameTable } from '../../table.svelte.js';
	import { lastLine } from '../eventText.logic.js';
	import type { matFor } from '../mat.js';
	import { paint } from '../paint.js';
	import { oppStatus } from '../prompt.logic.js';

	interface Props {
		variant: 'rail' | 'strip';
		watch: GameTable<PublicView, PrivateView, Action>;
		seats: number[];
		mats: ReturnType<typeof matFor>[];
		onship: (seat: number) => void;
	}
	let { variant, watch, seats, mats, onship }: Props = $props();
	const { name, isBot, online, avatar } = $derived(watch);
	const pub = $derived(watch.pub);
	const status = (s: number) => (pub ? oppStatus(pub, s, watch.waiting) : null);
	/** A seat is on turn only when the table waits on it alone. */
	const onTurn = (s: number) => watch.waiting.length === 1 && watch.waiting[0] === s;

	const rivals = $derived<RivalEntry[]>(
		seats.map((s) => {
			const p = panelOf(mats[s], new Set(['claimed']));
			return {
				seat: s,
				name: name(s),
				mat: mats[s],
				panel: {
					...p,
					stats: p.stats.map((st) => (st.label === 'shipParts' ? { ...st, label: 'parts' } : st))
				},
				avatar: avatar(s),
				profile: watch.publicProfile(s),
				portrait: paint.shipPawn(s),
				bot: isBot(s),
				online: isBot(s) || online(s),
				turn: onTurn(s),
				last: status(s) ?? (pub ? lastLine(pub.events, s) : null),
				tut: `seat-${s}`,
				matSeat: true,
				onclick: () => onship(s)
			};
		})
	);
</script>

<RivalsList {variant} {rivals} tut="rivals" />
