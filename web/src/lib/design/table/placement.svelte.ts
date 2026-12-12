/**
 * Where your mat goes. On a wide landscape window the board is short of height, not width, so a
 * game that opts in puts your mat in a column on the left (`PlayerMat placement="side"`, through
 * `GameShell`'s `mine`) and the board takes the full height. Everywhere else it stays below the
 * board.
 *
 * 1200px: below that, a left column and the rail would leave the board narrower than the bottom
 * mat leaves it short.
 */
import { MediaQuery } from 'svelte/reactivity';

export const SIDE_MAT_QUERY = '(min-width: 1200px) and (min-aspect-ratio: 5/4)';

export const sideMat = new MediaQuery(SIDE_MAT_QUERY);

/**
 * The same, from 1024px, for a table whose board gains from it earlier: one with a tall bottom mat
 * and a rail that can go narrow. Pair it with narrower columns below 1280px.
 */
export const earlySideMat = new MediaQuery('(min-width: 1024px) and (min-aspect-ratio: 5/4)');

/**
 * Phone landscape (`844×390`, `667×375`) and short desktop windows (`900×500`): never enough height
 * to stack a bottom dock under the board, so the player's mat moves into a scrollable side column.
 */
export const compactLandscape = new MediaQuery('(max-height: 540px) and (min-aspect-ratio: 4/3)');

/**
 * Combined side-column mat trigger: landscape tablets/desktops (`≥ 768px`, aspect ≥ 5/4) OR
 * compact landscape (`≤ 540px` tall, aspect ≥ 4/3). Eliminates resize cliffs and makes phone
 * landscape and medium resized windows playable.
 */
export const tableSideMat = new MediaQuery(
	'(min-width: 768px) and (min-aspect-ratio: 5/4), (max-height: 540px) and (min-aspect-ratio: 4/3)'
);
