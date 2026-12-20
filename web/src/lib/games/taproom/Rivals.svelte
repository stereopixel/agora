<!--
	The other seats (M16): delegates to shared `RivalsList` (compact `SeatPanel` in the desktop
	rail, mini `OpponentMat` strip over the board on phones). Tap any rival to inspect their tavern.
-->
<script lang="ts">
	import RivalsList, { type RivalEntry } from '#lib/design/table/RivalsList.svelte';
	import type { Mat } from '#lib/design/table/mat.js';
	import type { Action, PrivateView, PublicView } from '#lib/engine/taproom.js';
	import type { GameTable } from '../table.svelte.js';
	import { oppStatus } from './words.js';

	interface Props {
		variant: 'rail' | 'strip';
		watch: GameTable<PublicView, PrivateView, Action>;
		seats: number[];
		mats: Mat[];
		/** The tavern on the board now. */
		viewing: number;
		onlook: (seat: number) => void;
	}
	let { variant, watch, seats, mats, viewing, onlook }: Props = $props();
	const { name, isBot, online, avatar } = $derived(watch);
	const pub = $derived(watch.pub);
	const status = (s: number) => (pub ? oppStatus(pub, s, watch.waiting) : null);
	const onTurn = (s: number) => watch.waiting.length === 1 && watch.waiting[0] === s;

	const rivals = $derived<RivalEntry[]>(
		seats.map((s) => ({
			seat: s,
			name: name(s),
			mat: mats[s],
			avatar: avatar(s),
			profile: watch.publicProfile(s),
			bot: isBot(s),
			online: isBot(s) || online(s),
			turn: onTurn(s),
			last: status(s),
			showing: viewing === s,
			tut: `rival:${s}`,
			matSeat: true,
			onclick: () => onlook(s)
		}))
	);
</script>

<RivalsList {variant} {rivals} />
