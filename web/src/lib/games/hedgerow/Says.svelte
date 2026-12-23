<!-- Words with the pictures of things among them. -->
<script lang="ts">
	import Sign from './Sign.svelte';
	import type { Piece } from './text.js';

	let { says }: { says: readonly Piece[] } = $props();
	/** Each piece with the comma, colon or the like that follows it, so none is left on its own. */
	const pieces = $derived.by(() => {
		const out: { p: Piece; end: string }[] = [];
		for (const p of says) {
			const mark = typeof p === 'string' && out.length ? /^\s*([:;,?.]+)\s*/.exec(p) : null;
			if (mark) out[out.length - 1]!.end += mark[1];
			const rest = mark ? (p as string).slice(mark[0].length) : p;
			if (rest !== '') out.push({ p: typeof rest === 'string' ? rest.trim() : rest, end: '' });
		}
		return out;
	});
	/** "2 eggs" stays together. */
	const gap = (i: number) => {
		const last = pieces[i - 1]!.p;
		return typeof last === 'string' && /\d$/.test(last) ? '\u00a0' : ' ';
	};
</script>

{#each pieces as { p, end }, i (i)}{i ? gap(i) : ''}{#if typeof p === 'string'}{p}{end}{:else}<span
			class="sign-and"
		>
			<Sign of={p.sign} named />{#if end}<span class="mark">{end}</span>{/if}
		</span>{/if}{/each}

<style>
	.sign-and {
		white-space: nowrap;
	}
	/* pictures have a little air of their own */
	.mark {
		margin-left: -0.04em;
	}
</style>
