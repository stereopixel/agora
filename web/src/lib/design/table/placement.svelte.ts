/** Which windows get which table layout. */
import { MediaQuery } from 'svelte/reactivity';

/**
 * Phone landscape (`844×390`, `667×375`) and short desktop windows (`900×500`): never enough height
 * to stack a bottom dock under the board, so the player's mat moves into a scrollable side column.
 */
export const compactLandscape = new MediaQuery('(max-height: 540px) and (min-aspect-ratio: 4/3)');

/** A tablet on its side or a low window: the side column stays, closer together (see the styles). */
export const lowSide = new MediaQuery('(min-width: 768px) and (max-height: 820px)');

/**
 * Combined side-column mat trigger: landscape tablets/desktops (`≥ 768px`, aspect ≥ 5/4) OR
 * compact landscape (`≤ 540px` tall, aspect ≥ 4/3). Eliminates resize cliffs and makes phone
 * landscape and medium resized windows playable.
 */
export const tableSideMat = new MediaQuery(
	'(min-width: 768px) and (min-aspect-ratio: 5/4), (max-height: 540px) and (min-aspect-ratio: 4/3)'
);
