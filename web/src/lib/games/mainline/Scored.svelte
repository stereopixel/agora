<!--
	The map after the game: pick a player and every part of their score is listed, the routes' points
	stand on the routes, and tapping a line of the list lights what earned it.
-->
<script lang="ts" module>
	/** What a line of the list lights. */
	export type Lit = { ticket: number } | 'line' | null;
</script>

<script lang="ts">
	import Icon from '#lib/design/Icon.svelte';
	import { seatVar } from '#lib/design/table/seats.js';
	import type { PublicView } from '#lib/engine/mainline.js';
	import { signed } from './closing.js';
	import { RULES, ticketName } from './data.js';
	import { lentOn, ticketTrail } from './trail.js';

	interface Props {
		pub: PublicView;
		me: number;
		name: (seat: number) => string;
		/** Whose score; null: everyone's routes. */
		seat: number | null;
		lit: Lit;
		onseat: (seat: number) => void;
		onlit: (lit: Lit) => void;
	}
	let { pub, me, name, seat, lit, onseat, onlit }: Props = $props();
	const order = $derived(
		pub.finals.map((f, s) => ({ s, total: f.total })).sort((a, b) => b.total - a.total)
	);
	const who = (s: number) => (s === me ? 'You' : name(s));
	const same = (a: Lit, b: Lit) =>
		a === b || (!!a && !!b && a !== 'line' && b !== 'line' && a.ticket === b.ticket);
	const rows = $derived.by(() => {
		if (seat === null) return [];
		const f = pub.finals[seat];
		const built = pub.owners.filter((o) => o === seat).length;
		const ticket = (t: number, ok: boolean, by = '') => ({
			key: `t${t}`,
			label: ticketName(t) + by,
			points: ok ? RULES.tickets[t].points : -RULES.tickets[t].points,
			lit: { ticket: t } as Lit
		});
		return [
			{ key: 'routes', label: `${built} routes`, points: f.routes, lit: null as Lit },
			...f.tickets.done.map((t) =>
				ticket(t, true, lentOn(pub, seat, ticketTrail(pub, seat, t)).length ? ' (station)' : '')
			),
			...f.tickets.missed.map((t) => ticket(t, false)),
			{
				key: 'stations',
				label: `${RULES.stations - pub.players[seat].stations.length} stations left`,
				points: f.stations,
				lit: null as Lit
			},
			{
				key: 'line',
				label: `Longest line: ${pub.players[seat].longest}`,
				points: f.express,
				lit: 'line' as Lit
			}
		];
	});
</script>

<div class="scored" data-tut="scored">
	<div class="seats" role="group" aria-label="Whose points">
		{#each order as o (o.s)}
			<button aria-pressed={seat === o.s} onclick={() => onseat(o.s)}>
				<i style:background={seatVar(o.s)}></i><span>{who(o.s)}</span><b class="num">{o.total}</b>
			</button>
		{/each}
	</div>
	{#if seat === null}
		<p class="all">Each route shows its points. Pick a player for the rest.</p>
	{:else}
		<ul>
			{#each rows as r (r.key)}
				<li>
					{#if r.lit}
						<button
							class="part"
							aria-pressed={same(lit, r.lit)}
							onclick={() => onlit(same(lit, r.lit) ? null : r.lit)}
						>
							<Icon name="eye" size={14} />
							<span>{r.label}</span><b class="num" class:bad={r.points < 0}>{signed(r.points)}</b>
						</button>
					{:else}
						<p class="part"><span>{r.label}</span><b class="num">{signed(r.points)}</b></p>
					{/if}
				</li>
			{/each}
		</ul>
	{/if}
</div>

<style>
	.scored {
		border-radius: 0.5rem;
		background: var(--surface);
		padding: 0.4rem;
	}
	.scored,
	.scored :global(*) {
		text-shadow: none;
	}
	.seats {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(6.6rem, 1fr));
		gap: 0.3rem;
	}
	button {
		display: flex;
		width: 100%;
		min-height: 2.2rem;
		align-items: center;
		gap: 0.4rem;
		border: 1.5px solid var(--line-strong);
		border-radius: 0.5rem;
		background: var(--surface-2);
		padding: 0.1rem 0.55rem;
		text-align: left;
		font-weight: 600;
		font-size: 0.88rem;
	}
	button:hover {
		border-color: var(--ink);
	}
	button[aria-pressed='true'] {
		border-color: var(--ink);
		background: var(--ink);
		color: var(--surface);
	}
	i {
		width: 0.8rem;
		height: 0.8rem;
		flex: none;
		border: 1.5px solid var(--ml-ink);
		border-radius: 50%;
	}
	span {
		min-width: 0;
		flex: 1;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	ul {
		display: grid;
		gap: 0.2rem;
		margin-top: 0.5rem;
	}
	.part {
		display: flex;
		min-height: 1.85rem;
		align-items: center;
		gap: 0.4rem;
		padding: 0 0.55rem;
		font-size: 0.86rem;
		font-weight: 600;
	}
	.bad {
		color: var(--danger);
	}
	[aria-pressed='true'] .bad {
		color: inherit;
	}
	.all {
		margin-top: 0.5rem;
		font-size: 0.88rem;
	}
</style>
