<script lang="ts">
	// Hosting moved into a sheet on the home page; old links land there.
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	onMount(() => goto('/', { replaceState: true }));
</script>
