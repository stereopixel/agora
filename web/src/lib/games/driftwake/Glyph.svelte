<!--
	A Driftwake glyph on a 24 grid: a requirement (and the cards that meet it), a miss, a hazard
	die, Prestige or Credits. Drawn in `currentColor` unless `tone` colours it by its requirement.
-->
<script lang="ts" module>
	export type GlyphName =
		| 'reactor'
		| 'thruster'
		| 'shield'
		| 'damage'
		| 'crew'
		| 'miss'
		| 'hazard'
		| 'prestige'
		| 'credits'
		| 'bonus';
	export const PATHS: Record<GlyphName, string> = {
		reactor: 'M13 2 5 13h6l-1 9 8-11h-6z',
		thruster: 'M12 2c3 3 4 7 4 11l-4 3-4-3c0-4 1-8 4-11zM9 17l-2 5M15 17l2 5M12 18v4',
		shield: 'M12 2.5 19.5 5v6c0 5-3.2 8.6-7.5 10.5C7.7 19.6 4.5 16 4.5 11V5z',
		damage: 'M12 2l2 6 6-3-3 6 5 2-5 2 3 6-6-3-2 6-2-6-6 3 3-6-5-2 5-2-3-6 6 3z',
		crew: 'M12 3.5a3.8 3.8 0 1 0 0 7.6 3.8 3.8 0 0 0 0-7.6zM4.5 21c0-4.4 3.4-7.5 7.5-7.5s7.5 3.1 7.5 7.5',
		miss: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM5.6 5.6l12.8 12.8',
		hazard:
			'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM8.5 8.5h.01M15.5 15.5h.01M12 12h.01',
		prestige: 'M12 3l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.4l-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z',
		credits:
			'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM14.5 9c-.5-1-1.5-1.5-2.5-1.5-1.5 0-2.5.8-2.5 2s1 1.7 2.5 2 2.5.8 2.5 2-1 2-2.5 2c-1 0-2-.5-2.5-1.5M12 6v1.5M12 16.5V18',
		bonus:
			'M4 8h16v4H4zM6 12v9h12v-9M12 8v13M12 8c-2-4-6-4-6-1.5S10 8 12 8zM12 8c2-4 6-4 6-1.5S14 8 12 8z'
	};
	const FILLED = new Set<GlyphName>(['reactor', 'shield', 'damage', 'prestige']);
</script>

<script lang="ts">
	interface Props {
		name: GlyphName;
		size?: number;
		/** Colour it by its own token (`--dw-<name>`) instead of the text colour. */
		tone?: boolean;
		class?: string;
	}
	let { name, size = 16, tone = false, class: klass = '' }: Props = $props();
	const color = $derived(
		tone
			? name === 'hazard'
				? 'var(--dw-hazard)'
				: name === 'prestige'
					? 'var(--dw-prestige)'
					: name === 'credits' || name === 'bonus'
						? 'currentColor'
						: `var(--dw-${name})`
			: 'currentColor'
	);
</script>

<svg
	viewBox="0 0 24 24"
	width={size}
	height={size}
	class="shrink-0 {klass}"
	aria-hidden="true"
	style:color
>
	<path
		d={PATHS[name]}
		fill={FILLED.has(name) ? 'currentColor' : 'none'}
		stroke="currentColor"
		stroke-width={FILLED.has(name) ? 1 : 1.8}
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
</svg>
