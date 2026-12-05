<!-- The others: mats down the rail on wide screens, a strip over the board on narrow ones. -->
<script lang="ts">
	import OpponentMat from '#lib/design/table/OpponentMat.svelte';
	import type { DeltaPulse } from '#lib/design/table/Delta.svelte';
	import type { Action, PrivateView, PublicView } from '#lib/engine/driftwake.js';
	import type { GameTable } from '../../table.svelte.js';
	import { lastLine } from '../eventText.logic.js';
	import ShipButton from '../look/ShipButton.svelte';
	import type { matFor } from '../mat.js';
	import { oppStatus } from '../prompt.logic.js';

	interface Props {
		variant: 'rail' | 'strip';
		watch: GameTable<PublicView, PrivateView, Action>;
		seats: number[];
		mats: ReturnType<typeof matFor>[];
		pulse: (seat: number) => DeltaPulse | null;
		onship: (seat: number) => void;
	}
	let { variant, watch, seats, mats, pulse, onship }: Props = $props();
	const { name, isBot, online, avatar } = $derived(watch);
	const pub = $derived(watch.pub);
	const status = (s: number) => (pub ? oppStatus(pub, s, watch.waiting) : null);
	/** A seat is on turn only when the table waits on it alone. */
	const onTurn = (s: number) => watch.waiting.length === 1 && watch.waiting[0] === s;
</script>

{#if variant === 'rail'}
	{#each seats as s (s)}
		<OpponentMat
			mat={mats[s]}
			name={name(s)}
			avatar={avatar(s)}
			bot={isBot(s)}
			online={isBot(s) || online(s)}
			turn={onTurn(s)}
			status={status(s)}
			event={pub ? lastLine(pub.events, s) : null}
			pulse={pulse(s)}
			over={pub?.phase === 'over'}
		>
			{#snippet contents()}
				<ShipButton
					shipParts={pub?.players[s].shipParts ?? []}
					label="Look over {name(s)}’s ship"
					onclick={() => onship(s)}
				/>
			{/snippet}
		</OpponentMat>
	{/each}
{:else}
	<ul class="flex gap-2 overflow-x-auto px-2 pt-2 text-ink" aria-label="The other players">
		{#each seats as s (s)}
			<li>
				<OpponentMat
					variant="mini"
					mat={mats[s]}
					name={name(s)}
					avatar={avatar(s)}
					bot={isBot(s)}
					online={isBot(s) || online(s)}
					turn={onTurn(s)}
					pulse={pulse(s)}
					onclick={() => onship(s)}
				/>
			</li>
		{/each}
	</ul>
{/if}
