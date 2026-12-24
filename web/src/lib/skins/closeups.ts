/** Every game's close-ups for the shop (`closeup.ts`). A new game must say what its looks are about. */
import type { GameId } from '#lib/engine/index.js';
import { briarwoodCloseUps } from '#lib/games/briarwood/closeups.js';
import { colossiCloseUps } from '#lib/games/colossi/closeups.js';
import { driftwakeCloseUps } from '#lib/games/driftwake/closeups.js';
import { emberholmCloseUps } from '#lib/games/emberholm/closeups.js';
import { hedgerowCloseUps } from '#lib/games/hedgerow/closeups.js';
import { mainlineCloseUps } from '#lib/games/mainline/closeups.js';
import { marchwallCloseUps } from '#lib/games/marchwall/closeups.js';
import { quaysideCloseUps } from '#lib/games/quayside/closeups.js';
import { taproomCloseUps } from '#lib/games/taproom/closeups.js';
import { artRoot } from './art.js';
import type { CloseUp, CloseUps } from './closeup.js';

const OF: Record<GameId, CloseUps> = {
	quayside: quaysideCloseUps,
	emberholm: emberholmCloseUps,
	briarwood: briarwoodCloseUps,
	driftwake: driftwakeCloseUps,
	marchwall: marchwallCloseUps,
	taproom: taproomCloseUps,
	mainline: mainlineCloseUps,
	colossi: colossiCloseUps,
	hedgerow: hedgerowCloseUps
};

export const closeUpsOf = (game: GameId, art: string | undefined, hd = false): CloseUp[] =>
	OF[game](artRoot(game, art), hd);
