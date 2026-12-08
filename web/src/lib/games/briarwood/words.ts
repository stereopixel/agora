/**
 * What the prompt says on your turn: the question in a few words, and what to tap. Pure; the table
 * hands over the plan as it stands.
 */
import type { Action, Faction, Prompt, PublicView, Stage, Turn } from '#lib/engine/briarwood.js';
import {
	COLUMNS,
	COLUMN_NAME,
	FACTION_NAME,
	RULES,
	SUPPORTERS,
	isWanderer,
	vagabondFor
} from './data.js';
import type { Description } from './draft.js';
import { allianceHint, edictHint, vagabondHint } from './guidance.js';
import { ofType } from './plan.js';
import type { Mode } from './table.types.js';

export interface Say {
	pub: PublicView;
	legal: Action[];
	faction: Faction | null;
	/** Your turn's step; null on another's turn. */
	stage: Stage | null;
	turn: Turn | null;
	myPrompt: Prompt | null;
	mode: Mode | null;
	draft: Action | null;
	/** The move Confirm would send, in words. */
	move: Description | null;
	from: number | null;
	moves: number;
	mill: number | null;
	/** Room for a longer headline. */
	wide: boolean;
	/** The planned move could carry fewer warriors. */
	fewer: boolean;
	/** Other glades or forests can still be tapped. */
	retap: boolean;
	/** A choice of pieces is open under the move. */
	share: boolean;
	/** Allies who could come, and other targets: how many to choose from. */
	companions: number;
	targetChoices: number;
	keeping: boolean;
	edicting: boolean;
	edictCard: boolean;
	discardNeed: number;
	trimNeed: number;
	itemNeed: number;
	itemMode: string | null;
	/** Mills still to get timber, when there is too little. */
	timber: number | null;
	/** Supporters the planned uprising or unrest takes; 0 when none is planned. */
	spend: number;
	actionsLeft: number;
}

export function headline(c: Say): string {
	const {
		pub,
		legal,
		faction,
		stage,
		turn: t,
		myPrompt,
		draft,
		move,
		wide,
		keeping,
		edicting,
		discardNeed,
		trimNeed,
		itemNeed,
		timber: timberDraft,
		actionsLeft
	} = c;
	const setup = pub.phase.type === 'setup' ? pub.phase.step : null;
	const w = vagabondFor(pub, faction);
	const wandering = isWanderer(faction);
	// a long title (a player's name in it) is on the card below; the headline stays short
	if (draft && move) {
		// a faction or character: the card below names it, so a phone's headline is just the question
		if (!wide && (draft.type === 'pick' || draft.type === 'character')) return 'Play it?';
		return move.title.length > (wide ? 26 : 16) ? `${move.confirm}?` : `${move.title}?`;
	}
	if (setup?.type === 'pick') return 'Pick a faction';
	if (keeping) return 'Put two back';
	if (setup?.type === 'faction') {
		if (myPrompt?.type === 'lord' || ofType(legal, 'lord').length) return 'Choose a lord';
		if (isWanderer(setup.faction)) return w?.character ? 'Pick a forest' : 'Pick a character';
		if (setup.faction === 'cult')
			return ofType(legal, 'setOutcast').length ? 'Name the Outcast' : 'Place the Cult';
		if (setup.faction === 'company') return 'Place four warriors';
		return setup.faction === 'marquise' && pub.marquise?.dam === null ? 'Place the dam' : 'Set up';
	}
	switch (myPrompt?.type) {
		case 'ambush':
			return 'Ambush?';
		case 'foil':
			return 'Foil the ambush?';
		case 'effects':
			return 'Use your cards?';
		case 'losses':
			return 'Choose your losses';
		case 'mend':
			return 'Save your warriors?';
		case 'lord':
			return 'Choose a new lord';
		case 'eyrie':
			return 'Place an eyrie';
		case 'discard':
			return `Discard ${discardNeed}`;
		case 'outcry':
			return 'Outcry: give a card';
		case 'purge':
			return 'A den is lost';
		case 'trim':
			return `Discard ${trimNeed} supporter${trimNeed > 1 ? 's' : ''}`;
		case 'allies':
			return 'Fight beside allies?';
		case 'damage':
			return `Take ${myPrompt.count} hit${myPrompt.count > 1 ? 's' : ''}`;
		case 'capacity':
			return 'Your pack is too full';
		case 'protector':
			return 'Enlist the Arbiter?';
		case 'loot':
			return 'Take a card from the ruin?';
		case 'trade':
			return 'Lose funds with the post';
	}
	if (ofType(legal, 'setOutcast').length) return 'Name the Outcast';
	if (stage?.type === 'dawn' && ofType(legal, 'buy').length && !draft) return 'Buy a service?';
	if (faction === 'cult' && stage?.type === 'dawn') return 'Conspiracies?';
	if (faction === 'cult' && stage?.type === 'day')
		return ofType(legal, 'ritual').length ? 'Perform a ritual' : 'Reveal cards';
	if (wandering && stage?.type === 'dawn')
		return stage.step === 0 ? `Refresh ${itemNeed} items` : 'Slink?';
	if (wandering && stage?.type === 'day') return 'Your Day';
	if (faction === 'alliance' && stage?.type === 'dawn') {
		if (stage.step === 0) return ofType(legal, 'uprising').length ? 'Rise up?' : 'No uprising now';
		return ofType(legal, 'stir').length ? 'Stir unrest?' : 'No unrest to stir';
	}
	if (faction === 'alliance' && stage?.type === 'dusk' && stage.step === 0) {
		const n = Math.max(0, (pub.alliance?.captains ?? 0) - (t?.actions ?? 0));
		return `${n} night raid${n === 1 ? '' : 's'} left`;
	}
	if (timberDraft) return 'Place your timber';
	if (edicting) return 'Add to the Edict';
	if (faction === 'marquise' && stage?.type === 'day')
		return actionsLeft
			? `${actionsLeft} action${actionsLeft > 1 ? 's' : ''} left`
			: 'No actions left';
	if (faction === 'eyrie' && stage?.type === 'day') {
		const col = t ? COLUMNS[t.column] : null;
		return col ? `Edict: ${COLUMN_NAME[col]}` : 'Edict done';
	}
	if (stage?.type === 'dawnStart' || stage?.type === 'dayStart' || stage?.type === 'duskStart')
		return 'Use a card?';
	if (stage?.type === 'dawnFree') return 'Anything in Dawn?';
	return 'Your move';
}

export function hintFor(c: Say): string {
	const {
		pub,
		legal,
		faction,
		stage,
		turn: t,
		myPrompt,
		mode,
		draft,
		move,
		from,
		moves,
		mill,
		fewer,
		retap,
		share,
		companions,
		targetChoices,
		keeping,
		edicting,
		edictCard,
		discardNeed,
		trimNeed,
		itemNeed,
		itemMode,
		timber: timberDraft,
		spend: spendCost
	} = c;
	const setup = pub.phase.type === 'setup' ? pub.phase.step : null;
	const w = vagabondFor(pub, faction);
	const wandering = isWanderer(faction);
	const spending = spendCost > 0;
	if (draft && move && !share && !companions && !targetChoices) {
		if (fewer) return 'Use − and + for fewer warriors, then confirm.';
		if (retap) return 'Tap somewhere else to change it.';
		if (draft.type === 'pick' || draft.type === 'character')
			return 'Read its card, then confirm. Tap another to compare.';
		return 'Check the details, then confirm.';
	}
	if (setup?.type === 'pick')
		return pub.seats > 2
			? 'Tap one to read how it plays.'
			: 'Two players: Marquise or Eyrie. Tap one to read it.';
	if (keeping) return 'Tap the two cards that go back on the deck.';
	if (setup?.type === 'faction') {
		if (ofType(legal, 'lord').length) return 'Your lord puts your two Stewards on the Edict.';
		if (setup.faction === 'eyrie') return 'Tap a corner: an eyrie and six warriors.';
		if (setup.faction === 'cult')
			return ofType(legal, 'setOutcast').length
				? 'The Outcast suit marks where you plot. Pick one.'
				: 'Tap a ringed corner: four warriors and a garden, and one warrior beside it.';
		if (setup.faction === 'company')
			return 'Tap four glades that touch a river, then confirm: a warrior in each.';
		if (isWanderer(setup.faction))
			return w?.character
				? 'Tap a ringed forest. Items hide under the ruins.'
				: 'Each has its own items and torch action. Tap one to read it.';
		if (pub.marquise?.dam === null) return 'Tap a corner glade for the dam.';
		return 'Tap a ringed glade: the dam’s, or one a path away.';
	}
	switch (myPrompt?.type) {
		case 'ambush':
			return 'A matching ambush card deals the attacker two hits before the dice. Or hold back.';
		case 'foil':
			return 'Play a matching ambush to cancel theirs.';
		case 'effects':
			return 'Your crafted battle cards: pick any (or none), then Done.';
		case 'losses':
			return `Lose ${myPrompt.count} building${myPrompt.count > 1 ? 's or tokens' : ' or token'} in glade ${myPrompt.glade + 1}.`;
		case 'mend':
			return `Tap a card matching glade ${myPrompt.glade + 1} to send them to the dam instead, or let them go.`;
		case 'lord':
			return 'Your Stewards move to the new lord’s columns.';
		case 'eyrie':
			return 'Tap a ringed glade: an eyrie and 3 warriors.';
		case 'discard':
			return `Hand limit ${RULES.handLimit}: tap ${discardNeed} card${discardNeed > 1 ? 's' : ''} to discard.`;
		case 'outcry':
			return ofType(legal, 'noMatch').length
				? `Nothing matches glade ${myPrompt.glade + 1}: the Alliance sees your hand.`
				: `Unrest in glade ${myPrompt.glade + 1}: tap a card matching it.`;
		case 'purge':
			return `Supporters matching glade ${myPrompt.glade + 1} are discarded.`;
		case 'trim':
			return `No den left: keep ${SUPPORTERS}. Tap supporters to discard.`;
		case 'allies':
			return 'Their warriors add to your hits, and take some of yours.';
		case 'damage':
			return itemNeed
				? `Tap ${itemNeed} item${itemNeed > 1 ? 's' : ''} to damage.`
				: 'Your allies take them all.';
		case 'capacity':
			return `Tap ${itemNeed} item${itemNeed > 1 ? 's' : ''} to leave behind (not from a track).`;
		case 'protector':
			return 'The Arbiter takes your hits as his own, and you deal none through him.';
		case 'loot':
			return 'The ruin was already picked: take one card from the discards, or nothing.';
		case 'trade':
			return 'A trade post of yours was removed: half your funds go with it.';
	}
	if (ofType(legal, 'setOutcast').length)
		return 'Pick the suit the Cult starts with as the Outcast.';
	if (mode === 'buy') return 'Pick a service. You pay the Company’s price.';
	if (mode === 'placeDuchy') return 'Tap a corner glade: a tunnel and warriors start there.';
	if (mode === 'placeCorvid') return 'Tap a glade of each suit for your warriors, then confirm.';
	if (mode === 'raise-citadel' || mode === 'raise-market')
		return draft?.type === 'raise'
			? 'Tap another card to pay with, or confirm.'
			: 'Tap a glade you rule with a slot.';
	if (mode === 'dig')
		return draft?.type === 'dig'
			? 'Tap another card to spend, or confirm.'
			: 'Tap a glade with no tunnel.';
	if (mode === 'clear') return 'Tap a glade at the end of a closed path.';
	if (mode === 'flip') return 'Tap a glade where a face-down plot lies by your warriors.';
	if (mode === 'trick') return 'Tap one plot, then the plot to swap it with.';
	if (mode === 'muster')
		return 'Tap a card: a warrior in each glade of its suit. Tap a Bird again for another suit.';
	if (mode?.startsWith('scheme-'))
		return 'Tap a glade with no plot and enough warriors to give up.';
	if (mode?.startsWith('expose-'))
		return from === null
			? 'Tap a glade with a face-down plot where you have a piece.'
			: 'Tap a card matching that glade to show.';
	if (mode?.startsWith('sway-'))
		return 'Tap the cards to reveal; each needs its own glade of its suit.';
	if (mode?.startsWith('min~'))
		return mode.endsWith('~bank')
			? 'Tap cards of one suit to spend, one point each.'
			: mode.endsWith('~move')
				? 'Tap where the warriors move from, then where to.'
				: 'Tap a glade.';
	if (mode === 'crusade') return 'Tap an Outcast glade where you have warriors: battle there.';
	if (mode === 'crusadeMove') return 'Tap an Outcast glade you move from, then where you land.';
	if (mode === 'convert') return 'Tap an Outcast glade with an enemy warrior.';
	if (mode === 'sanctify') return 'Tap an Outcast glade with an enemy building.';
	if (mode === 'reveal') return 'Tap the cards to show, then confirm. Each gives one ritual.';
	if (mode === 'ritualBuild') return 'Tap a glade you rule matching a revealed card.';
	if (mode === 'ritualRecruit') return 'Tap a glade matching a revealed card.';
	if (mode === 'ritual') return 'Pick a revealed card to score or sacrifice.';
	if (mode === 'fund') return 'Pick a craft, an export or a draw.';
	if (mode === 'fundMove') return 'Tap where the warriors move from, then where to.';
	if (mode === 'fundBattle' || mode === 'fundRecruit' || mode === 'fundPost') return 'Tap a glade.';
	if (draft?.type === 'craft') return 'Choose the pieces, then confirm.';
	if (draft?.type === 'recruit' && share) return 'Too few warriors for every lodge: choose.';
	if (draft?.type === 'build' && share) return 'Choose which timber pays, then confirm.';
	if (!draft && timberDraft) return `${timberDraft} timber left, fewer than your mills: choose.`;
	if (itemMode === 'refresh') return `Tap ${itemNeed} used (dashed) items to turn them face up.`;
	if (itemMode === 'repair') return 'Tap a damaged item.';
	if (itemMode === 'lieLow') return `Tap ${itemNeed} damaged items. Your Day then ends.`;
	if (draft?.type === 'aid') return 'Choose what to use, then confirm.';
	if (draft?.type === 'quest') return 'Score for quests of this suit, or draw two cards.';
	if (companions) return 'Allied warriors can walk with you.';
	if (targetChoices) return 'Choose who, then confirm.';
	if (mode === 'aid') return 'Tap a card matching your glade. They get it.';
	if (mode === 'quest') return 'Pick a quest you can complete here.';
	if (mode === 'strike') return 'Pick what to strike.';
	if (mode === 'lift') return 'Pick whose card you take.';
	if (mode === 'oddJobs') return 'Open the discard pile and take a card.';
	if (mode === 'coalition') return 'Tap your dominance card.';
	if (faction === 'eyrie' && stage?.type === 'day' && !draft) {
		const hint = edictHint(c);
		if (hint) return hint;
	}
	if (mode === 'slink') return 'A free step: tap a ringed glade or forest, or stay put.';
	if (wandering && stage?.type === 'day' && !mode) return vagabondHint(c);
	if (spending)
		return spendCost > 1
			? `Spends ${spendCost} supporters. Tap to swap, then confirm.`
			: 'Spends a supporter. Tap another to swap, then confirm.';
	if (edicting)
		return edictCard
			? 'Now pick its column. The card stays and repeats every turn.'
			: 'Add 1 or 2 cards (one Bird at most). They stay and repeat every turn.';
	if (mode === 'march')
		return from === null
			? moves
				? 'Tap where a second move starts, or confirm.'
				: 'Tap where to move from (rule it or the goal).'
			: 'Now tap where they go.';
	if (mode === 'overtime')
		return mill === null ? 'Tap a glade with a mill.' : 'Tap a card matching that glade.';
	if (mode === 'hawk') return 'Tap a Bird card to spend it for one more action.';
	if (mode === 'rally') return 'Tap a card to add it to your supporters.';
	if (mode === 'drill') return 'Tap a card matching a glade with a den.';
	if (mode === 'dominance') return 'Tap the card you pay with.';
	if (mode === 'raidMove')
		return from === null ? 'Tap where to move from.' : 'Now tap where they go.';
	if (faction === 'alliance' && stage?.type === 'dawn') return allianceHint(c) ?? '';
	if (mode) return 'Tap a ringed glade, then confirm.';
	if (faction === 'marquise' && stage?.type === 'day')
		return t?.crafting
			? 'Craft first (tap a card), then take actions.'
			: 'Pick an action below, or end your Day.';
	if (faction === 'alliance') {
		const hint = allianceHint(c);
		if (hint) return hint;
	}
	if (stage && stage.type !== 'day') return 'Cards in your play area may act now.';
	return 'Tap a card to read or craft it.';
}

/** The line under "Waiting": who is doing what. */
export function waitingHint(pub: PublicView, name: (seat: number) => string): string {
	const b = pub.battle;
	if (b) return `${name(b.attacker)} attacks ${name(b.defender)} in glade ${b.glade + 1}.`;
	const w = pub.waiting;
	if (pub.phase.type === 'setup' && pub.phase.step.type === 'pick')
		return w === null ? 'Factions are being chosen.' : `${name(w)} is picking a faction.`;
	const f = w === null ? null : pub.players[w]?.faction;
	if (!f) return '';
	const col = f === 'eyrie' && pub.turn?.stage.type === 'day' ? COLUMNS[pub.turn.column] : null;
	return col
		? `The ${FACTION_NAME[f]} carries out its Edict: ${COLUMN_NAME[col]}.`
		: `The ${FACTION_NAME[f]} plays.`;
}
