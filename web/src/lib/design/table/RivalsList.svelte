<!--
	Shared rival player list (M16): renders compact `SeatPanel` cards stacked in the desktop side
	rail (`variant="rail"`), or a horizontal strip of `OpponentMat variant="mini"` chips over the
	board on narrow screens (`variant="strip"`). Games pass normalized `RivalEntry` items and an
	optional `extra` snippet for per-rival body content (e.g. Briarwood's `Holdings`).
-->
<script lang="ts" module>
	import type { PublicProfile } from '#lib/profile/profile.svelte.js';
	import type { DeltaPulse } from './Delta.svelte';
	import type { Mat } from './mat.js';
	import { panelOf } from './panel.js';

	export type RivalPanel = ReturnType<typeof panelOf>;

	export interface RivalEntry {
		seat: number;
		name: string;
		mat: Mat;
		/** Optional custom SeatPanel projection; defaults to `panelOf(mat)`. */
		panel?: RivalPanel;
		avatar?: string | null;
		profile?: PublicProfile | null;
		portrait?: string | null;
		portraitBg?: string;
		faction?: string;
		onfaction?: () => void;
		/** Short status shown on mobile `OpponentMat` mini chips. */
		status?: string | null;
		bot?: boolean;
		online?: boolean;
		turn?: boolean;
		last?: string | null;
		showing?: boolean;
		pulse?: DeltaPulse | null;
		/** Optional `data-tut` attribute value. */
		tut?: string;
		/** Optional `data-mat-seat` tagging for FX targeting. */
		matSeat?: boolean;
		/** Tapping the rival (rail `onshow` when `showButton` is true, and strip `onclick`). */
		onclick?: () => void;
	}
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import OpponentMat from './OpponentMat.svelte';
	import SeatPanel from './SeatPanel.svelte';

	interface Props {
		variant: 'rail' | 'strip';
		rivals: RivalEntry[];
		/** Whether the rail SeatPanel renders a clickable show button via `entry.onclick`. */
		railShow?: boolean;
		/** Optional `data-tut` on the outer wrapper. */
		tut?: string;
		/** Extra CSS class on the strip `<ul>` or rail container. */
		class?: string;
		/** Optional per-rival body rendered inside the rail `SeatPanel`. */
		extra?: Snippet<[RivalEntry]>;
	}
	let {
		variant,
		rivals,
		railShow = true,
		tut,
		class: klass = '',
		extra
	}: Props = $props();
</script>

{#if variant === 'rail'}
	<div class="flex flex-col gap-2 {klass}" data-tut={tut}>
		{#each rivals as r (r.seat)}
			{@const p = r.panel ?? panelOf(r.mat)}
			<div data-mat-seat={r.matSeat ? r.seat : undefined} data-tut={r.tut}>
				<SeatPanel
					{...p}
					compact
					name={r.name}
					faction={r.faction}
					onfaction={r.onfaction}
					avatar={r.avatar ?? null}
					profile={r.profile ?? null}
					portrait={r.portrait ?? undefined}
					portraitBg={r.portraitBg}
					bot={r.bot}
					online={r.online}
					turn={r.turn}
					last={r.last}
					showing={r.showing}
					onshow={railShow ? r.onclick : undefined}
				>
					{#if extra}{@render extra(r)}{/if}
				</SeatPanel>
			</div>
		{/each}
	</div>
{:else}
	<ul
		class="flex gap-2 overflow-x-auto px-2 pt-2 text-ink {klass}"
		aria-label="The other players"
		data-tut={tut}
	>
		{#each rivals as r (r.seat)}
			<li data-mat-seat={r.matSeat ? r.seat : undefined} data-tut={r.tut}>
				<OpponentMat
					variant="mini"
					mat={r.mat}
					status={r.status}
					name={r.name}
					avatar={r.avatar ?? undefined}
					bot={r.bot}
					online={r.online}
					turn={r.turn}
					pulse={r.pulse}
					onclick={r.onclick}
				/>
			</li>
		{/each}
	</ul>
{/if}
