<script lang="ts">
	import AppHeader from '#lib/design/AppHeader.svelte';
	import { diagnose, type NetReport } from '#lib/net/diagnose.js';
	import NetworkTest from '#lib/screens/NetworkTest.svelte';

	let report = $state<NetReport | null>(null);
	let step = $state<string | null>(null);

	async function run() {
		step = 'Starting';
		try {
			report = await diagnose((s) => (step = s));
		} finally {
			step = null;
		}
	}
</script>

<svelte:head><title>Network test · Agora</title></svelte:head>

<AppHeader />
<NetworkTest {report} {step} onRun={run} />
