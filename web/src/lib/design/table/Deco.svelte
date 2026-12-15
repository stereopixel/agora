<!--
	A table theme's props (premium skins): a copper pipe along the turn bar (`bar`), a gauge on a
	seat panel's corner (`panel`), brackets on the rulebook page's corners (`rule`). It draws only
	what the theme's `--deco-*` tokens give (`design/themes.ts`) and nothing under any other theme.
	It never takes a click, is hidden from screen readers, and sits on its host's edge, never over
	its text: the host is `position: relative`.

	`puff` lets a little steam out of the bar's right end, once, each time it turns true (your turn
	starts); only a theme that sets `--deco-steam`, and never under reduced motion.
-->
<script lang="ts">
	interface Props {
		part: 'bar' | 'panel' | 'rule';
		puff?: boolean;
	}
	let { part, puff = false }: Props = $props();
</script>

<span class="deco {part}" class:puff aria-hidden="true"></span>

<style>
	.deco {
		position: absolute;
		pointer-events: none;
		z-index: 2;
	}
	.bar {
		inset-inline: -6px;
		top: calc(var(--deco-bar-h) * -0.75);
		/* a theme whose bar art hangs below the pipe (elbows) sets a taller box */
		height: var(--deco-bar-box, var(--deco-bar-h));
		background: var(--deco-bar);
		filter: drop-shadow(0 2px 2px rgb(0 0 0 / 0.35));
	}
	.panel {
		top: calc(var(--deco-panel-size) * -0.35);
		right: calc(var(--deco-panel-size) * -0.3);
		width: var(--deco-panel-size);
		height: var(--deco-panel-size);
		background: var(--deco-panel);
		filter: drop-shadow(0 2px 2px rgb(0 0 0 / 0.35));
	}
	.rule {
		inset: 4px;
		background: var(--deco-rule);
	}
	/* steam from the valve at the pipe's right end */
	.bar::after {
		content: '';
		position: absolute;
		right: 10px;
		top: calc(var(--deco-bar-h) * -0.9);
		width: 28px;
		height: 28px;
		border-radius: 50%;
		background: radial-gradient(circle, var(--deco-steam) 0 30%, transparent 70%);
		opacity: 0;
	}
	.bar.puff::after {
		animation: puff 1.4s ease-out;
	}
	@keyframes puff {
		0% {
			opacity: 0;
			transform: translateY(6px) scale(0.4);
		}
		25% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translateY(-22px) scale(1.6);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.bar.puff::after {
			animation: none;
		}
	}
</style>
