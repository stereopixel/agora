<script lang="ts">
	import '../app.css';
	import { onMount } from 'svelte';
	import Toaster from '#lib/design/Toaster.svelte';
	import { retryArt } from '#lib/design/retry-art.js';
	import { isArt } from '#lib/skins/art.js';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
	// painted art that fails to load is hidden and asked for again (`design/retry-art.ts`)
	onMount(() => retryArt((url) => isArt(url)));
</script>

{@render children()}
<Toaster />
