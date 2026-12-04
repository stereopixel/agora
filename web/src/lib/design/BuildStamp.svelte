<script lang="ts">
	import { PROTOCOL_VERSION } from '#lib/protocol/messages.js';

	/** The engine build of the game being played, once its module is loaded. */
	let { engine = null }: { engine?: string | null } = $props();
</script>

<p class="text-xs text-ink-soft tabular-nums">
	{#if engine}engine {engine} ·
	{/if}protocol {PROTOCOL_VERSION} · {__COMMIT__}
</p>
