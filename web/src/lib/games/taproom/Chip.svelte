<!-- A Thaler, a Beer, a victory-point shield or a Noble mark, with its number. -->
<script lang="ts">
	interface Props {
		kind: 'thaler' | 'beer' | 'vp';
		n: number | string;
		/** Edge in px. */
		size?: number;
		label?: string;
	}
	let { kind, n, size = 22, label }: Props = $props();
	const WORDS = { thaler: 'Thalers', beer: 'Beer', vp: 'points' };
</script>

<span
	class="chip {kind}"
	style="--s:{size}px"
	role="img"
	aria-label={label ?? `${n} ${WORDS[kind]}`}
>
	{n}
</span>

<style>
	.chip {
		display: inline-flex;
		flex: none;
		align-items: center;
		justify-content: center;
		box-sizing: border-box;
		min-width: var(--s);
		height: var(--s);
		padding: 0 0.15em;
		font-size: calc(var(--s) * 0.55);
		font-weight: 700;
		line-height: 1;
		font-variant-numeric: tabular-nums;
	}
	.thaler {
		border-radius: 50%;
		background: var(--tp-gold);
		color: var(--tp-ink);
		box-shadow: inset 0 0 0 max(1.5px, calc(var(--s) * 0.09)) var(--tp-gold-edge);
	}
	.beer {
		border-radius: 28%;
		background: var(--tp-beer);
		color: var(--tp-ink);
		box-shadow: inset 0 0 0 max(1.5px, calc(var(--s) * 0.09)) var(--tp-beer-edge);
	}
	.vp {
		border-radius: 22% 22% 50% 50%;
		background: var(--tp-vp);
		color: var(--tp-paper);
	}
</style>
