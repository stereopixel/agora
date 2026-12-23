<!-- Plays the last story again (`Director.replay`): at the start of the bar's answers. -->
<script lang="ts">
	import Icon from '../Icon.svelte';
	import type { Director } from './director.svelte.js';

	let { director }: { director: Director } = $props();
</script>

<button
	class="btn-ghost h-11 min-w-11 justify-center px-2"
	aria-label="Replay what just happened"
	title="Replay what just happened"
	onclick={() => director.replay()}
>
	<Icon name="refresh" size={16} />
</button>
