<!-- The seven kinds of building, each with its mark, a painting and what it is for. -->
<script lang="ts">
	import { useArt } from '#lib/skins/art.js';
	import Mark from './Mark.svelte';
	import { paint } from './paint.js';
	import { KINDS, named } from './reference.js';

	const root = useArt('colossi');
</script>

<ul class="kinds plain">
	{#each KINDS as k (k.family)}
		<li style:--f="var(--co-{k.family})">
			<img src={paint.building(named(k.show), root())} alt="" loading="lazy" />
			<span><b><Mark of={k.family} size={20} label="" /> {k.name}</b>{k.says}</span>
		</li>
	{/each}
</ul>

<style>
	.kinds {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 15rem), 1fr));
		gap: 0.5rem;
		padding: 0;
		list-style: none;
	}
	li {
		display: grid;
		grid-template-columns: 3.4rem minmax(0, 1fr);
		align-items: center;
		gap: 0.7rem;
		overflow: hidden;
		border: 1.5px solid var(--line);
		border-left: 0.35rem solid var(--f);
		border-radius: 0.6rem;
		background: var(--surface);
		padding: 0.35rem;
	}
	img {
		width: 3.4rem;
		height: 4.2rem;
		border-radius: 0.35rem;
		object-fit: cover;
	}
	span {
		font-size: 0.9rem;
		line-height: 1.3;
	}
	b {
		display: flex;
		align-items: center;
		gap: 0.35rem;
		font-size: 0.95rem;
	}
</style>
