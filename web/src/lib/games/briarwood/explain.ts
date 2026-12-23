/** The table's explanations, for tooltips and the cards a tap opens. Public knowledge only. */
import type { Column, Item, PublicView, Standing, WItem, Works } from '#lib/engine/briarwood.js';
import {
	BOARDS,
	CHARACTER,
	buildKind,
	tokenKind,
	type BuildKind,
	type TokenKind,
	EFFECT_TEXT,
	FACTION_SHORT,
	ITEM_NAME,
	LORD_NAME,
	LORD_TEXT,
	RULES,
	STANDING_NAME,
	SUIT_NAME,
	WORKS,
	WORKS_NAME,
	cardOf,
	cardText,
	costText,
	questOf
} from './data.js';
import { WARRIOR_FACTIONS, slotsOf } from './board.logic.js';
import { power } from './model.js';

const BUILDING: Record<BuildKind | TokenKind, string> = {
	mill: 'Mill: makes 1 timber each Dawn.',
	workshop: 'Workshop: crafts for the Marquise.',
	lodge: 'Lodge: recruits a warrior, and adds cards at Dusk.',
	eyrie: 'Eyrie: scores at Dusk; the Edict recruits and crafts here.',
	den: 'Den: the Alliance’s base; drills captains.',
	garden:
		'Garden: the Lizard Cult’s; counts toward rule, and the Cult builds and crafts through it.',
	citadel:
		'Citadel: the Underground Duchy’s; it crafts, shows warrior icons and scores through ministers.',
	market: 'Market: the Underground Duchy’s; it crafts and adds a card to its Dusk draw.',
	tunnel: 'Tunnel: links its glade to the Burrow, where only the Duchy goes.',
	plot: 'Plot token: a Corvid plot. Face down, only the Corvids know which; enemy pieces beside it can try an Exposure.',
	ruin: 'Ruin: fills a slot. A Vagabond can explore it.',
	timber: 'Timber: pays for the Marquise’s buildings.',
	dam: 'Dam: only the Marquise may place pieces here.',
	unrest: 'Unrest: others moving warriors in owe the Alliance a card.',
	trade: 'Trade post: the Riverfolk Company scores from it, and funds pay its deeds.'
};

/** What is in a glade, a line at a time. */
export function gladeFacts(pub: PublicView, i: number, name: (seat: number) => string): string[] {
	const board = BOARDS[pub.board];
	const g = pub.glades[i];
	const burrow = i >= board.glades.length;
	const out = [burrow ? 'The Burrow.' : `${SUIT_NAME[g.suit]} glade ${i + 1}.`];
	out.push(
		g.ruler
			? `Ruled by the ${FACTION_SHORT[g.ruler]} (${power(g, g.ruler)} warriors and buildings).`
			: 'Nobody rules it.'
	);
	for (const [k, f] of WARRIOR_FACTIONS.entries()) {
		const n = g.warriors[k];
		const seat = pub.players.findIndex((p) => p.faction === f);
		if (n) out.push(`${name(seat)} (${FACTION_SHORT[f]}): ${n} warrior${n === 1 ? '' : 's'}.`);
	}
	for (const w of [pub.vagabond, pub.vagabond2]) {
		const at = w?.place;
		if (at && 'glade' in at && at.glade === i) out.push('A Vagabond is here.');
	}
	const counted = (list: (BuildKind | TokenKind)[]) => {
		for (const x of new Set(list)) {
			const n = list.filter((y) => y === x).length;
			out.push(n > 1 ? `${n} × ${BUILDING[x]}` : BUILDING[x]);
		}
	};
	counted(g.buildings.map(buildKind));
	counted(g.tokens.map(tokenKind));
	if (burrow) {
		out.push('Only the Duchy may enter, from any glade with a tunnel. The Duchy always rules it.');
		return out;
	}
	const free = slotsOf(pub, board, i).filter((s) => s === null).length;
	out.push(free ? `${free} free building slot${free === 1 ? '' : 's'}.` : 'No free building slot.');
	out.push(`Paths to glades ${board.glades[i].neighbours.map((n) => n + 1).join(', ')}.`);
	if (pub.ferry === i) out.push('The Ferry is here: one move a turn may cross the lake.');
	if (board.pass === i) out.push('The Pass: whoever rules it at the end of their turn scores 1.');
	return out;
}

const HELP: Record<string, string> = {
	march: 'Up to two moves. You must rule where a move starts or ends.',
	battle: 'Attack an enemy: both roll, you deal the higher die, capped by your warriors.',
	recruit: 'Place a warrior at your buildings that recruit.',
	'build-mill': 'Pay timber to build a mill in a glade you rule. Mills make timber.',
	'build-workshop': 'Pay timber to build a workshop in a glade you rule. Workshops craft.',
	'build-lodge': 'Pay timber to build a lodge in a glade you rule. Lodges recruit and draw.',
	overtime: 'Spend a card matching a mill’s glade to put 1 timber there.',
	hawk: 'Spend a Bird card for one more action this turn.',
	'col-recruit': 'Edict: recruit at an eyrie of each card’s suit.',
	'col-move': 'Edict: move from a glade of each card’s suit.',
	'col-battle': 'Edict: battle in a glade of each card’s suit.',
	'col-build': 'Edict: build an eyrie in a glade of each card’s suit that you rule.',
	disgrace: 'Only when the Edict can’t be carried out: lose points, clear it, pick a new lord.',
	uprise: 'Spend 2 supporters in a restless glade: clear enemies and set up a den.',
	stir: 'Spend supporters to put unrest in a glade next to unrest. It scores.',
	rally: 'Add a card from your hand to your supporters.',
	drill: 'Spend a card matching a den’s glade: a warrior becomes a captain.',
	raidMove: 'Night raid: a move.',
	raidRecruit: 'Night raid: recruit a warrior at a den.',
	organise: 'Night raid: turn one of your warriors in a calm glade into unrest.',
	travel: 'Move along a path. Costs boots, and another into hostile ground.',
	slink: 'Slip to a next-door glade or forest, free.',
	explore: 'Exhaust a torch: take the item under a ruin here and score 1.',
	aid: 'Give a matching card to a player here, using an item. It improves your standing.',
	quest: 'Exhaust a quest’s two items in a matching glade for points or cards.',
	strike: 'Exhaust a crossbow to remove an enemy piece in your glade.',
	repair: 'Exhaust a hammer to repair a damaged item.',
	lift: 'Exhaust a torch to take a random card from a player here.',
	instigate:
		'Exhaust a torch: make one player battle another, both with pieces here. You score what either loses.',
	scorch:
		'Exhaust a torch: burn this glade. Nothing is placed or moves in, and once you leave you cannot return.',
	crusade:
		'Spend acolytes: battle in an Outcast glade, or move out of one and battle where you land.',
	convert: 'Spend acolytes: swap an enemy warrior in an Outcast glade for one of yours.',
	sanctify: 'Spend acolytes: swap an enemy building in an Outcast glade for a garden.',
	reveal: 'Show cards from your hand. Each allows one ritual, and nothing else this Day.',
	ritualBuild: 'Ritual: a garden in a glade you rule that matches a revealed card.',
	ritualRecruit: 'Ritual: a warrior in a glade matching a revealed card.',
	ritualScore:
		'Ritual: spend a revealed card to score your gardens of its suit, once a suit a turn.',
	ritualSacrifice: 'Ritual: spend a revealed Bird card: a warrior joins the acolytes.',
	fundMove: 'Commit a fund to move warriors, rivers included.',
	fundBattle: 'Commit a fund to battle.',
	fundRecruit: 'Spend a fund for a warrior in a glade with a river.',
	fundPost:
		'Spend two funds of the glade’s ruler: place its trade post and a warrior there. It scores.',
	fund: 'Commit funds on your trade posts to craft a card, or export it for a warrior.',
	fundDraw: 'Commit a fund to draw a card.',
	buy: 'Pay the Company’s price (warriors from your supply, or items if you are a Vagabond) for a service this turn.',
	oddJobs: 'Exhaust a torch to take a matching card from the discards.',
	lieLow: 'Exhaust a torch to repair three items; your Day then ends.',
	coalition: 'Play a dominance card to join the player with the fewest points.',
	dominance: 'Spend a card of its suit to take a dominance card from beside the board.',
	exchange: EFFECT_TEXT.rabbitExchange,
	grandClaim: EFFECT_TEXT.grandClaim,
	rob: EFFECT_TEXT.highwayRobbery,
	warBurrow: EFFECT_TEXT.warBurrow,
	tithe: EFFECT_TEXT.titheReeve,
	eavesdrop: EFFECT_TEXT.eavesdroppers,
	bootmaker: EFFECT_TEXT.bootmaker
};

const UNDERWORLD_HELP: Record<string, string> = {
	'raise-citadel':
		'Reveal a card: place a citadel in a glade you rule that matches it. It crafts and shows warrior icons.',
	'raise-market':
		'Reveal a card: place a market in a glade you rule that matches it. It crafts and draws a card at Dusk.',
	burrow: 'Place one warrior in the Burrow.',
	dig: 'Spend a card for a tunnel in a matching glade with none, then bring up to four warriors from the Burrow there.',
	flip: 'Turn a face-down plot over in a glade with your warriors. It scores a point per face-up plot, then acts.',
	muster:
		'Spend a card: a warrior in each glade of its suit (a Bird: you name the suit). Once a turn.',
	trick: 'Swap two plots on the map, both face up or both face down.',
	sway: 'Reveal 2, 3 or 4 cards to win a minister over, each with a glade of its suit holding your piece.',
	clear: 'Spend a card to open a closed path for good and score a point.',
	placeDuchy: 'Tap a corner glade: a tunnel and two warriors there, two in each next-door glade.',
	placeCorvid: 'Tap a glade of each suit: a warrior in each.'
};
const PLOT_HELP: Record<string, string> = {
	bomb: 'Place a bomb plot face down. Flipped, it removes every enemy piece in its glade.',
	snare: 'Place a snare plot face down. Face up, enemies can’t be placed in or leave its glade.',
	extortion: 'Place an extortion plot face down. Flipped, it takes a card from each enemy there.',
	raid: 'Place a raid plot face down. Removed, it puts a warrior in each next-door glade.'
};

/** What an action tile does. */
export function actionHelp(id: string): string {
	if (HELP[id]) return HELP[id];
	if (UNDERWORLD_HELP[id]) return UNDERWORLD_HELP[id];
	if (id.startsWith('scheme-')) return PLOT_HELP[id.slice(7)] ?? '';
	if (id.startsWith('expose-'))
		return 'Show a card matching a glade where you have a piece beside a face-down plot, and name this plot. Right: it is removed and you score a point. Wrong: the Corvids take the card.';
	if (id.startsWith('sway-'))
		return 'Reveal cards, each with a glade of its suit where you have a piece, to win this minister over. You score its crown.';
	if (id.startsWith('min~') || id.startsWith('min:'))
		return 'A swayed minister acts, once in Parliament.';
	return '';
}

/** A card by its face, in a sentence or two. */
export function cardHelp(face: number): string {
	const d = cardOf(face);
	if (!d) return '';
	return `${d.name}: ${SUIT_NAME[d.suit]} card, costs ${costText(d.cost)}. ${cardText(d)}`;
}

/** What a badge on a mat means: a kept card, a lord, a character, an item. */
export function badgeHelp(badge: string): string {
	const card = RULES.cards.find((c) => c.name === badge);
	if (card) return cardText(card);
	const lord = (Object.keys(LORD_NAME) as (keyof typeof LORD_NAME)[]).find(
		(k) => LORD_NAME[k] === badge
	);
	if (lord) return LORD_TEXT[lord].text;
	const character = Object.values(CHARACTER).find((c) => c.name === badge);
	if (character) return `${character.special}: ${character.text}`;
	if (badge === 'In a coalition') return 'The Vagabond wins if the partner does.';
	if (Object.values(ITEM_NAME).some((n) => badge.startsWith(n))) return 'Items crafted so far.';
	return '';
}

/** A space on one of the Marquise's building tracks (R6.3.6). `i` counts from the left. */
export function worksSpaceHelp(works: Works, i: number, built: number): string {
	const k = WORKS.indexOf(works);
	const cost = RULES.worksCost[i];
	const name = WORKS_NAME[works].toLowerCase();
	const price = `${cost ? `costs ${cost} timber` : 'free'} and scores ${RULES.worksPoints[k][i]}`;
	if (i < built) return `Built: this ${name} is on the board.`;
	return i === built ? `Your next ${name} ${price}.` : `A later ${name}: it ${price}.`;
}

/** A space on the Alliance's unrest track (R8.2.5). `out` is how many are on the board. */
export function unrestSpaceHelp(i: number, out: number): string {
	const cost = RULES.unrestCost[i];
	const price = `takes ${cost} supporter${cost > 1 ? 's' : ''} and scores ${RULES.unrestPoints[i]}`;
	if (i < out) return 'Placed: this unrest is on the board.';
	return i === out ? `The next unrest ${price}.` : `A later unrest: it ${price}.`;
}

const ITEM_USE: Record<Item, string> = {
	boots: 'Exhaust to move. A second to enter a hostile glade.',
	sword: 'Exhaust to battle. Undamaged swords set how many hits you can deal.',
	crossbow: 'Exhaust to strike: remove an enemy piece in your glade.',
	hammer: 'Exhaust to repair a damaged item, or to craft.',
	torch: 'Exhaust to explore a ruin, or for your character’s action.',
	kettle: 'While ready, two more items refresh each Dawn.',
	coins: 'While ready, you draw one more card each Dusk.',
	bag: 'While ready, you can keep two more items.'
};

/** One of the Vagabond's items: how it stands and what it is for (R9.2.5, R9.5). */
export function itemHelp(x: WItem): string {
	const state = x.damaged ? 'damaged' : x.up ? 'ready' : 'exhausted';
	const fix = x.damaged
		? ' Repair it with a hammer, or rest in a forest.'
		: x.up
			? ''
			: ' It refreshes at Dawn.';
	return `${ITEM_NAME[x.item]}, ${state}. ${ITEM_USE[x.item]}${fix}`;
}

const COLUMN_HELP: Record<Column, string> = {
	recruit: 'Recruit: for each card, a warrior at an eyrie of its suit.',
	move: 'Move: for each card, a move from a glade of its suit.',
	battle: 'Battle: for each card, a battle in a glade of its suit.',
	build: 'Build: for each card, an eyrie in a glade of its suit that you rule.'
};
/** A column of the Edict (R7.5.2). */
export const columnHelp = (c: Column): string => `${COLUMN_HELP[c]} A Bird card works anywhere.`;

export const STEWARD_HELP =
	'Steward: a Bird card the lord keeps in this column. It stays through disgrace.';

/** Where a faction stands with the Vagabond (R9.2.9). `aided`: Aids given toward the next step. */
export function standingHelp(s: Standing, aided: number): string {
	if (s === 'hostile')
		return 'Hostile: moving into their warriors costs an extra boots; removing their pieces in your battles scores 1 more.';
	if (s === 'allied')
		return `Allied: each Aid scores ${RULES.allyAidPoints}, and their warriors may move and fight with you.`;
	const step = s === 'wary' ? 0 : s === 'friendlyOne' ? 1 : 2;
	const left = RULES.aidCost[step] - aided;
	return `${STANDING_NAME[s]}: ${left} more Aid${left > 1 ? 's' : ''} in one turn moves them up and scores ${RULES.aidPoints[step]}.`;
}

/** A quest face up (R9.5.5). */
export function questHelp(face: number): string {
	const q = questOf(face);
	if (!q) return '';
	const items = q.items.map((i) => ITEM_NAME[i].toLowerCase()).join(' and ');
	const suit = SUIT_NAME[q.suit];
	return `${q.name}: in a ${suit} glade, exhaust ${items}. Score 1 for each ${suit} quest done, this one included, or draw 2.`;
}
