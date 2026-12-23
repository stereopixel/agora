/**
 * The pace of the story being told (Slow, Fast, 2×, catching up), for what is drawn outside the
 * motion layer: `{@attach paced}` on an overlay runs every CSS animation in it at that pace, delays
 * included. So its styles are written once, in ms at normal pace, and always end with their step.
 */
let pace = $state(1);

/** Called by `useStory`: the director's pace. */
export function reportPace(now: number) {
	pace = now;
}

export function paced(el: Element) {
	const rate = pace;
	for (const a of el.getAnimations({ subtree: true })) a.playbackRate = rate;
}
