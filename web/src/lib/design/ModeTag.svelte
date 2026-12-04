<!--
	Names one of a game's expansions wherever a table shows (lobby, the table's header, history): a
	small tag so it reads as "this game, with more rules", never as another game. A table with
	several on shows one tag each (a table's header on a phone, one "+2" tag with a `label`).
-->
<script lang="ts">
	interface Props {
		/** "Ashfleet". */
		name: string;
		/** What it says to screen readers and on hover, if not `name` ("Ashfleet + Tidewild"). */
		label?: string;
		/** Drops the glyph on phones, where a table's header is short of room. */
		compact?: boolean;
		class?: string;
	}
	let { name, label, compact = false, class: klass = '' }: Props = $props();
</script>

<span class="tag {klass}" class:compact title="{label ?? name} expansion{label ? 's' : ''}">
	<svg viewBox="0 0 16 16" width="11" height="11" aria-hidden="true">
		<path d="M8 1.5 14.5 8 8 14.5 1.5 8z" fill="currentColor" />
	</svg>
	{#if label}
		<span aria-hidden="true">{name}</span><span class="sr-only">{label} expansions</span>
	{:else}
		{name}<span class="sr-only"> expansion</span>
	{/if}
</span>

<style>
	.tag {
		display: inline-flex;
		flex: none;
		align-items: center;
		gap: 0.3rem;
		border-radius: 999px;
		background: var(--expansion-soft);
		padding: 0.05rem 0.5rem;
		color: var(--expansion-ink);
		font-size: 0.72rem;
		font-weight: 650;
		line-height: 1.35rem;
		white-space: nowrap;
	}
	@media (max-width: 639px) {
		.compact {
			padding-inline: 0.4rem;
		}
		.compact svg {
			display: none;
		}
	}
</style>
