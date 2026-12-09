/**
 * Sounds every game can use (the `ui` pack). The render script and the player both read this list,
 * and a test checks the published manifest has exactly these.
 */
export const UI_SOUNDS = [
	'ui.tap',
	'ui.confirm',
	'ui.cancel',
	'ui.error',
	'ui.turn',
	'ui.notice',
	'ui.win',
	'ui.lose',
	'card.deal',
	'card.flip',
	'card.move',
	'dice.roll',
	'piece.place',
	'coin'
] as const;

export type UiSound = (typeof UI_SOUNDS)[number];

/**
 * The shared effects' sounds (the `fx` pack): each effect in `fx/fx.ts` names the ones it plays
 * and when, and the dice roll clacks once per touch.
 */
export const FX_SOUNDS = [
	'fx.slash',
	'fx.flurry',
	'fx.hit',
	'fx.thud',
	'fx.poof',
	'fx.shimmer',
	'fx.chest',
	'fx.boom',
	'dice.clack'
] as const;

export type FxSound = (typeof FX_SOUNDS)[number];
