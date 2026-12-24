<!--
	A player: their initial on their seat colour, with `prefs.seatShapes` their seat shape in the
	corner (so colour is never the only cue), and states: whose turn it is (accent ring), away (faded, dashed), bot.
-->
<script lang="ts">
	import Avatar from './Avatar.svelte';
	import Icon from './Icon.svelte';
	import SeatMark from './SeatMark.svelte';
	import { prefs } from '#lib/prefs.svelte.js';

	interface Props {
		seat: number;
		name: string;
		size?: 'xs' | 'sm' | 'md' | 'lg';
		turn?: boolean;
		/** False: lost connection. */
		online?: boolean;
		bot?: boolean;
		/** The player's avatar code: shown inside a ring of their seat colour. */
		avatar?: string | null;
		/** A painted face instead (a game's own rival): its picture. */
		portrait?: string;
		class?: string;
	}
	let {
		seat,
		name,
		size = 'md',
		turn = false,
		online = true,
		bot = false,
		avatar = null,
		portrait,
		class: klass = ''
	}: Props = $props();

	const dims = {
		xs: 'size-6 text-[0.7rem] rounded-md',
		sm: 'size-8 text-sm rounded-lg',
		md: 'size-10 text-base rounded-xl',
		lg: 'size-14 text-xl rounded-2xl'
	};
	const badge = { xs: 0, sm: 10, md: 12, lg: 15 };
	const px = { xs: 24, sm: 32, md: 40, lg: 56 };
	const initial = $derived((name.trim()[0] ?? '?').toUpperCase());
</script>

<span
	class="chip relative inline-grid shrink-0 place-items-center font-semibold {dims[size]} {klass}"
	class:turn
	class:away={!online}
	class:pic={avatar && !bot}
	style="--c: var(--seat-{seat % 8}); --on: var(--on-seat-{seat % 8})"
	aria-hidden="true"
>
	{#if portrait}<img
			src={portrait}
			alt=""
			class="absolute inset-0 size-full rounded-[inherit] object-cover object-[50%_18%]"
		/>{:else if bot}<Icon
			name="bot"
			size={size === 'lg' ? 26 : size === 'md' ? 20 : 15}
		/>{:else if avatar}<Avatar code={avatar} {name} size={px[size] - 4} />{:else}{initial}{/if}
	{#if badge[size] && prefs.seatShapes}
		<span
			class="absolute -right-1 -bottom-1 grid place-items-center rounded-full bg-surface p-[2px] shadow-[0_0_0_1px_var(--line)]"
		>
			<SeatMark {seat} size={badge[size]} />
		</span>
	{/if}
</span>

<style>
	.chip {
		background: var(--c);
		color: var(--on);
		transition: box-shadow 0.2s;
	}
	.pic {
		border-radius: 50%;
	}
	.turn {
		box-shadow:
			0 0 0 2px var(--surface),
			0 0 0 4px var(--accent);
		animation: turn 1.8s ease-in-out infinite;
	}
	.away {
		background: transparent;
		color: var(--c);
		outline: 2px dashed var(--c);
		outline-offset: -2px;
		opacity: 0.75;
	}
	@keyframes turn {
		50% {
			box-shadow:
				0 0 0 2px var(--surface),
				0 0 0 6px color-mix(in srgb, var(--accent) 45%, transparent);
		}
	}
</style>
