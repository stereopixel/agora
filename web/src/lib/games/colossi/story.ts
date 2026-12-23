/** What just happened at a Colossi table, told as a story (docs/motion.md). Pure. */
import type { Story } from '#lib/design/motion/story.js';
import type { PublicView } from '#lib/engine/colossi.js';

export function storyFor(_was: PublicView | null, _now: PublicView): Story {
	return { steps: [], summary: '' };
}
