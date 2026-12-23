<!--
	The anchored tutorial layer (docs/tutorials.md, "Beside the action"): the step's target ringed,
	the card placed beside it each frame clear of what is in play (`place.ts`, `keep.ts`), and,
	while a story plays, the card shrunk to one line out of the story's way.
	Nothing is dimmed: the board's own marks (`act-mark`) show where you can act.
-->
<script lang="ts">
	import Callout from './Callout.svelte';
	import Spotlight, { type TargetRect } from './Spotlight.svelte';
	import { barInset, keepRects } from './keep.js';
	import { placeCoach, type Placement } from './place.js';
	import type { TutorialSession } from './session.svelte.js';

	let { session }: { session: TutorialSession<any, any, any, any> } = $props();

	const step = $derived(session.step);
	const total = $derived(session.def.steps.length);
	const watching = $derived(session.storyPlaying);

	let rect = $state<TargetRect | null>(null);
	let cw = $state(0);
	let ch = $state(0);
	let at = $state<Placement | null>(null);

	// a target out of sight (below a scrolled sheet's fold, under the bar) is brought into view once
	$effect(() => {
		const id = watching ? null : session.target;
		if (!id) return;
		const t = setTimeout(() => {
			const el = [...document.querySelectorAll(`[data-tut="${CSS.escape(id)}"]`)].find(
				(e): e is HTMLElement => e instanceof HTMLElement && e.getBoundingClientRect().width > 0
			);
			if (!el) return;
			// the part of the view it may show in: its scroller's box, above the bar
			let box = { top: 0, bottom: window.innerHeight - barInset() };
			let scroller: HTMLElement | null = el.parentElement;
			while (scroller && !/(auto|scroll)/.test(getComputedStyle(scroller).overflowY))
				scroller = scroller.parentElement;
			if (scroller) {
				const sr = scroller.getBoundingClientRect();
				box = { top: Math.max(box.top, sr.top), bottom: Math.min(box.bottom, sr.bottom) };
			}
			const r = el.getBoundingClientRect();
			if (r.top < box.top - 1 || r.bottom > box.bottom + 1) {
				if (scroller) {
					const shift =
						r.top < box.top
							? r.top - box.top - 8
							: Math.min(r.bottom - box.bottom + 8, r.top - box.top);
					scroller.scrollBy({ top: shift, behavior: 'smooth' });
				} else el.scrollIntoView({ block: 'center', behavior: 'smooth' });
			}
		}, 250);
		return () => clearTimeout(t);
	});

	$effect(() => {
		let raf = 0;
		const tick = () => {
			raf = requestAnimationFrame(tick);
			if (!cw || !ch) return;
			const view = { w: window.innerWidth, h: window.innerHeight };
			const bottom = barInset();
			const keep = keepRects(watching ? null : rect);
			const next = placeCoach(watching ? null : rect, { w: cw, h: ch }, keep, view, bottom);
			// keep a placement until a better one is clearly better, so the card doesn't hop
			if (
				!at ||
				Math.abs(at.x - next.x) > 1 ||
				Math.abs(at.y - next.y) > 1 ||
				at.side !== next.side ||
				at.pointer !== next.pointer
			)
				at = next;
		};
		raf = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(raf);
	});
</script>

{#if step}
	<Spotlight target={watching ? null : session.target} bind:rect />
	<Callout
		step={Math.min(session.stepIndex + 1, total)}
		{total}
		kind={step.kind}
		title={watching && step.kind !== 'observe' ? 'Watch the table' : step.title}
		body={step.body}
		badge={step.badge}
		nextLabel={step.nextLabel}
		canBack={session.canBack}
		{watching}
		target={watching ? null : session.target}
		{at}
		bind:width={cw}
		bind:height={ch}
		onNext={() => session.next()}
		onBack={() => session.back()}
	/>
{/if}
