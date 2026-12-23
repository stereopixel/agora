<!-- A shop coin, drawn: the currency mark next to every price and on the balance. -->
<script lang="ts">
	let { size = 16, class: klass = '' }: { size?: number | string; class?: string } = $props();
</script>

<svg viewBox="0 0 20 20" width={size} height={size} class="shrink-0 {klass}" aria-hidden="true">
	<circle cx="10" cy="10" r="9" fill="var(--coin-edge)" />
	<circle cx="10" cy="9.2" r="8.2" fill="var(--coin)" />
	<circle
		cx="10"
		cy="9.2"
		r="5.6"
		fill="none"
		stroke="var(--coin-edge)"
		stroke-width="1.2"
		opacity="0.55"
	/>
	<path
		d="M10 5.6v7.2M7.6 9.2h4.8"
		stroke="var(--coin-edge)"
		stroke-width="1.5"
		stroke-linecap="round"
	/>
</svg>
