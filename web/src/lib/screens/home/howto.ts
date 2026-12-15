/**
 * How each game goes, in three short steps, for the landing's game details. Written from each
 * game's `RULES.md`; the full rules stay on `/rules`.
 */
import type { GameId } from '#lib/engine/index.js';

export const HOW_IT_PLAYS: Record<GameId, readonly [string, string, string]> = {
	hearts: [
		'Pass three cards you don’t want.',
		'Follow the suit that was led; the highest card takes the trick.',
		'Every heart is a point against you, the queen of spades 13. Fewest points wins.'
	],
	quayside: [
		'Each round you get new lots and shop tiles.',
		'Trade freely: lots, shops and money all change hands.',
		'Join shops of one trade into bigger businesses; they pay far more.'
	],
	dustreach: [
		'Lay rails across the continent to reach new land.',
		'Mine, farm and arm yourself with what you find.',
		'Hold out as the Sleepers wake, alone or against friends.'
	],
	briarwood: [
		'Each faction plays differently; the table shows you your own moves.',
		'Move warriors, build and battle for the clearings, in three phases a turn.',
		'Score points your faction’s way. First to 30 wins.'
	],
	driftwake: [
		'Build your deck as a free captain.',
		'Haggle over every job with the other crews.',
		'Fly it together: everyone shares the danger, only the terms bind.'
	],
	emberholm: [
		'Roll the dice: every land with that number pays its neighbours.',
		'Trade with the others for what you’re missing.',
		'Build roads, settlements and cities. First to ten points wins.'
	],
	marchwall: [
		'Draw a tile and lay it so its edges match the board.',
		'Put a follower on a road, town, priory or field it touches.',
		'A finished road or town scores, and your follower comes home.'
	],
	taproom: [
		'Each evening, draft dice from the shared pool.',
		'Put them to work: serve guests, brew, hire staff.',
		'Turn your coins into a famous house over eight evenings.'
	]
};
