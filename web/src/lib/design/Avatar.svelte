<!--
	A player's built avatar (`profile/avatar.ts`): shape, colours, pattern, emblem and trim, in ink
	lines like a printed token. A code this build can't draw shows the player's initial on a
	plain token instead, so a newer client's avatar never breaks an older one.
-->
<script lang="ts">
	import { EMBLEMS, INK, PALETTES, PAPER, SHAPES, parseAvatar } from '#lib/profile/avatar.js';

	interface Props {
		code: string | null | undefined;
		/** For the fallback initial and the accessible name. */
		name?: string;
		/** Pixels. */
		size?: number;
		/** Highlight: a yellow ring (your turn, the current page). */
		ring?: boolean;
		/** Announce it (otherwise decorative: the name is usually printed beside it). */
		label?: boolean;
		class?: string;
	}
	let {
		code,
		name = '',
		size = 40,
		ring = false,
		label = false,
		class: klass = ''
	}: Props = $props();

	const uid = $props.id();
	const parts = $derived(parseAvatar(code));
	const shape = $derived(SHAPES[parts?.shape ?? 0]);
	const pal = $derived(PALETTES[parts?.palette ?? fallbackPalette(name)]);
	const emblem = $derived(parts ? EMBLEMS[parts.emblem] : null);
	const initial = $derived((name.trim()[0] ?? '?').toUpperCase());

	function fallbackPalette(n: string) {
		let h = 0;
		for (const c of n) h = (h * 31 + c.charCodeAt(0)) >>> 0;
		return h % PALETTES.length;
	}

	const dots = [12, 24, 36, 48, 60].flatMap((x, i) =>
		[10, 22, 34, 46, 58].map((y) => [x + (i % 2) * 0, y + (i % 2 ? 6 : 0)])
	);
	const rays = Array.from({ length: 12 }, (_, i) => {
		const a = (i * Math.PI) / 6;
		const b = a + Math.PI / 12;
		return `M32 32L${32 + 50 * Math.cos(a)} ${32 + 50 * Math.sin(a)}L${32 + 50 * Math.cos(b)} ${32 + 50 * Math.sin(b)}z`;
	});
	const rivets = Array.from({ length: 8 }, (_, i) => {
		const a = (i * Math.PI) / 4 + Math.PI / 8;
		return [32 + 22 * Math.cos(a), 32 + 22 * Math.sin(a)];
	});
</script>

<svg
	width={size}
	height={size}
	viewBox="-5 -5 74 74"
	class="avatar shrink-0 {klass}"
	class:ringed={ring}
	role={label ? 'img' : undefined}
	aria-label={label ? `${name}'s avatar` : undefined}
	aria-hidden={label ? undefined : 'true'}
>
	<defs>
		<clipPath id="{uid}-clip"><path d={shape.d} /></clipPath>
	</defs>
	{#if ring}
		<path d={shape.d} fill="none" stroke="var(--accent)" stroke-width="9" />
	{/if}
	<path d={shape.d} fill={pal.bg} />
	<g clip-path="url(#{uid}-clip)" fill={pal.fg} stroke={pal.fg}>
		{#if parts}
			{#if parts.pattern === 1}
				{#each [-40, -26, -12, 2, 16, 30, 44, 58] as x (x)}
					<path d="M{x} 70L{x + 40} 0" stroke-width="5" fill="none" />
				{/each}
			{:else if parts.pattern === 2}
				{#each dots as [x, y], i (i)}<circle cx={x} cy={y} r="2.6" stroke="none" />{/each}
			{:else if parts.pattern === 3}
				{#each [14, 28, 42, 56] as y (y)}
					<path d="M-4 {y}q6-5 12 0t12 0 12 0 12 0 12 0 12 0" stroke-width="3.5" fill="none" />
				{/each}
			{:else if parts.pattern === 4}
				{#each [0, 1, 2, 3, 4, 5] as i (i)}
					{#each [0, 1, 2, 3, 4, 5] as j (j)}
						{#if (i + j) % 2 === 0}
							<rect x={i * 11} y={j * 11} width="11" height="11" stroke="none" />
						{/if}
					{/each}
				{/each}
			{:else if parts.pattern === 5}
				{#each rays as d, i (i)}<path {d} stroke="none" />{/each}
			{:else if parts.pattern === 6}
				<rect x="0" y="36" width="64" height="30" stroke="none" />
			{:else if parts.pattern === 7}
				{#each [10, 18, 26] as r (r)}
					<circle cx="32" cy="32" {r} fill="none" stroke-width="3" />
				{/each}
			{/if}
		{/if}
	</g>
	{#if parts && emblem}
		<g
			transform="translate(10 10) scale(1.8333)"
			stroke={INK}
			stroke-width="1.6"
			stroke-linecap="round"
			stroke-linejoin="round"
			fill="none"
		>
			{#if emblem.fill}<path d={emblem.fill} fill={PAPER} stroke="none" />{/if}
			<path d={emblem.d} />
		</g>
		{#if parts.trim === 1}
			<g fill={PAPER} stroke={INK} stroke-width="1.5" stroke-linejoin="round">
				<path d="M52 6l1.8 4.2L58 12l-4.2 1.8L52 18l-1.8-4.2L46 12l4.2-1.8z" />
				<path d="M11 46l1.2 2.8L15 50l-2.8 1.2L11 54l-1.2-2.8L7 50l2.8-1.2z" />
			</g>
		{:else if parts.trim === 2}
			<path
				d={shape.d}
				transform="translate(32 32) scale(0.84) translate(-32 -32)"
				fill="none"
				stroke={INK}
				stroke-width="2"
				stroke-dasharray="3.5 3.5"
				opacity="0.55"
			/>
		{:else if parts.trim === 3}
			{#each rivets as [x, y], i (i)}
				<circle cx={x} cy={y} r="2.2" fill={PAPER} stroke={INK} stroke-width="1.3" />
			{/each}
		{/if}
	{:else}
		<text x="32" y="33" text-anchor="middle" dominant-baseline="central" class="initial" fill={INK}>
			{initial}
		</text>
	{/if}
	<path d={shape.d} fill="none" stroke={INK} stroke-width="2.5" stroke-linejoin="round" />
</svg>

<style>
	.initial {
		font: 700 30px var(--font-sans);
	}
	.avatar {
		overflow: visible;
	}
</style>
