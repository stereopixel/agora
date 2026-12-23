<!-- What you hold on the map, the most points first: a tap shows it there. -->
<script lang="ts">
	import type { Feature } from '#lib/engine/marchwall.js';
	import { capital, KIND_NAME, leaders, names, sameFeature, sizeLine } from '../features.js';
	import { signOf } from '../symbols.js';

	interface Props {
		claims: Feature[];
		asked: Feature | null;
		me: number;
		who: (seat: number) => string;
		onask: (f: Feature | null) => void;
	}
	let { claims, asked, me, who, onask }: Props = $props();
	/** Who would score it, when that isn't you alone. */
	function rivalry(f: Feature): string | null {
		const top = leaders(f.holders);
		if (!top.includes(me)) return `${names(top, who)} ${top.length > 1 ? 'have' : 'has'} more`;
		return top.length > 1
			? `shared with ${names(
					top.filter((s) => s !== me),
					who
				)}`
			: null;
	}
</script>

{#if claims.length}
	<ul>
		{#each claims as f (`${f.kind}:${f.members[0].tile}:${JSON.stringify(f.members[0].piece)}`)}
			{@const on = sameFeature(f, asked)}
			{@const other = rivalry(f)}
			<li>
				<button class:on aria-pressed={on} onclick={() => onask(on ? null : f)}>
					<svg viewBox="0 0 24 24" aria-hidden="true"><path d={signOf(f.kind).d} /></svg>
					<span class="what">
						<b>{capital(KIND_NAME[f.kind])}</b>
						<span class:warn={other}>{other ?? sizeLine(f)}</span>
					</span>
					<span class="num pts">{f.points}</span>
				</button>
			</li>
		{/each}
	</ul>
{:else}
	<p>None of your followers are out.</p>
{/if}

<style>
	ul {
		display: grid;
		gap: 0.3rem;
	}
	button {
		display: flex;
		width: 100%;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.55rem;
		border: 1px solid var(--line);
		border-radius: 0.5rem;
		padding: 0.2rem 0.6rem;
		text-align: left;
		line-height: 1.2;
	}
	button:hover {
		background: var(--surface-2);
	}
	.on {
		border-color: var(--ink);
		background: var(--surface-2);
	}
	svg {
		width: 1.25rem;
		height: 1.25rem;
		flex: none;
		fill: currentColor;
	}
	.what {
		min-width: 0;
		flex: 1;
	}
	.what b {
		display: block;
		font-size: 0.86rem;
	}
	.what span {
		font-size: 0.78rem;
		color: var(--ink-soft);
	}
	.what .warn {
		color: var(--ink);
		font-weight: 600;
	}
	.pts {
		font-size: 1rem;
		font-weight: 750;
	}
	p {
		color: var(--ink-soft);
		font-size: 0.85rem;
	}
</style>
