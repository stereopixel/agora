/**
 * What a move waiting for your confirm says: a title, the details (cost, need, odds, gain, what
 * can't be taken back) and the button's word. Pure. Reads public knowledge and your own cards.
 */
import { type Action } from '#lib/engine/driftwake.js';
import { split } from './objectives.js';
import { RULES, crewOf, faceName, contract, shipPartDef, rewards } from './data.js';
import { ABILITY_SHIP_PART, abilityLabel, currentContract, howLabel } from './plan.js';
import {
	say,
	needs,
	odds,
	fullSockets,
	socketsLine,
	added,
	left,
	spend,
	cardText,
	who,
	shareLines,
	contractName,
	crewIn,
	type Description,
	type DraftContext
} from './draftWords.js';

export type { Description, DraftContext } from './draftWords.js';

export function describeMove(c: DraftContext, a: Action): Description {
	const { pub } = c;
	switch (a.type) {
		case 'solo': {
			const id = pub.board[a.slot]!;
			const j = contract(id);
			return say(`Take ${j.name} alone`, 'Take it', needs(id), odds(j.dice), `Pays ${rewards(j)}.`);
		}
		case 'negotiate': {
			const id = pub.board[a.slot]!;
			const j = contract(id);
			return say(
				`Negotiate ${j.name}`,
				'Negotiate',
				needs(id),
				`To share out: ${j.dice} hazard ${j.dice === 1 ? 'die' : 'dice'}, and ${rewards(j)}.`,
				`Negotiation ${pub.negotiated + 1} of ${RULES.negotiations} this turn.`
			);
		}
		case 'swapContract':
			return say(
				`Swap out ${contract(pub.board[a.slot]!).name}`,
				'Swap',
				pub.phase === 'stayAtBase' ? 'Free.' : `Pay 1 Credits, leaving ${left(c, 1)}.`,
				'It goes under the contract deck and a new contract turns up.'
			);
		case 'stayAtBase':
			return say(
				'Stay at base',
				'Stay at base',
				'Draw 2 objectives and keep 1.',
				`Take 1 Credits, for ${left(c, -1)}.`,
				'No contract this turn: you may replace one for free, then buy.'
			);
		case 'goSolo': {
			const id = currentContract(pub);
			return say(
				`Take ${contractName(pub)} alone`,
				'Go alone',
				'Ends the negotiation: you keep all the pay.',
				id !== null && odds(contract(id).dice)
			);
		}
		case 'giveUp':
			return say(
				`Give up on ${contractName(pub)}`,
				'Give up',
				'The contract stays on the Dispatch.',
				`That makes ${pub.negotiated + 1} of ${RULES.negotiations} negotiations used this turn.`
			);
		case 'accept':
		case 'decline': {
			const p = pub.proposals.find((x) => x.id === a.id);
			const whose = !p ? 'the' : p.from === c.me ? 'your' : `${c.name(p.from)}’s`;
			const shares = p ? shareLines(c, p.shares) : [];
			return a.type === 'accept'
				? say(`Agree to ${whose} terms`, 'Agree', ...shares, 'Launched terms are binding.')
				: say(`Turn down ${whose} terms`, 'Decline', ...shares, 'This ends the proposal.');
		}
		case 'propose':
			return say(
				'Propose these terms',
				'Propose',
				...shareLines(c, a.shares),
				'Everyone named must agree. Launched terms are binding.'
			);
		case 'launch': {
			const p = pub.proposals.find((x) => x.id === a.id);
			return say(
				`Launch ${contractName(pub)}`,
				'Launch',
				...(p ? shareLines(c, p.shares) : []),
				`${who(c, a.order[0])} ${a.order[0] === c.me ? 'go' : 'goes'} first on the floor.`,
				'The terms bind and the hazard dice are rolled.'
			);
		}
		case 'play': {
			const how = howLabel(a.card.face, a.how, c.face);
			return say(
				`Play ${faceName(a.card.face)}`,
				'Play',
				how !== 'Play' && `${how}.`,
				cardText(a.card.face)
			);
		}
		case 'use': {
			const m = pub.players[c.me].shipParts.find(
				(id) => shipPartDef(id).ability === ABILITY_SHIP_PART[a.ability.type]
			);
			const label = abilityLabel(a.ability);
			return say(
				`Use ${m === undefined ? 'the ship part' : shipPartDef(m).name}`,
				'Use',
				label !== 'use' && `${label[0].toUpperCase()}${label.slice(1)}.`,
				m !== undefined && shipPartDef(m).text
			);
		}
		case 'hire': {
			const face = crewIn(c, a.card);
			const crew = face !== null && !!crewOf(face);
			const cost = crew ? '1 Prestige' : `${1 + pub.mercRound + (pub.run?.hired ?? 0)} Credits`;
			const how = face === null ? 'Play' : howLabel(face, a.how, c.face);
			return say(
				`Hire ${face === null ? 'a hand' : faceName(face)}`,
				'Hire',
				`Costs ${cost} out of your share; nothing if the contract fails.`,
				how !== 'Play' && `${how}.`,
				crew && cardText(face)
			);
		}
		case 'pass':
			return a.to === null
				? say('Done', 'Done')
				: say(`Hand the floor to ${c.name(a.to)}`, 'Hand over');
		case 'pick': {
			if (!a.card) return say('Play neither', 'Continue', 'Neither is a Damage card.');
			const cobb = pub.run?.prompts[0]?.type === 'cobb';
			const how = howLabel(a.card.face, a.how, c.face);
			return say(
				`Play ${faceName(a.card.face)} ${cobb ? 'as Damage 5' : 'free'}`,
				'Play',
				how !== 'Play' && `${how}.`,
				!cobb && cardText(a.card.face)
			);
		}
		case 'trash':
			return a.card
				? say(
						`Trash ${faceName(a.card.face)}`,
						'Trash',
						'It leaves your deck for good.',
						cardText(a.card.face)
					)
				: say('Trash nothing', 'Continue');
		case 'bonusDeck':
			return say(
				`Draw from the ${a.crew ? 'crew' : 'shipPart'} deck`,
				'Draw',
				a.crew ? 'A crew card for your deck.' : 'A random ship part to install.'
			);
		case 'bonusKeep': {
			const [, m, card] = pub.bonus ?? [0, null, null];
			const what = m !== null ? shipPartDef(m).name : card ? faceName(card.face) : 'it';
			if (!a.keep) return say(`Put ${what} back`, 'Put back', 'It goes under its deck.');
			return say(
				`Keep ${what}`,
				'Keep',
				m !== null ? shipPartDef(m).text : cardText(card?.face ?? null),
				m !== null && added(m),
				m !== null && fullSockets(c) && socketsLine
			);
		}
		case 'remove': {
			const id = pub.players[c.me].shipParts[a.shipPart];
			return say(
				`Remove ${shipPartDef(id).name}`,
				'Remove',
				'It leaves the game. The cards it added stay in your deck.'
			);
		}
		case 'buyShipPart': {
			const id = pub.armory[a.slot]!;
			const m = shipPartDef(id);
			return say(
				`Buy ${m.name}`,
				'Buy',
				spend(c, m.cost),
				m.text,
				added(id),
				fullSockets(c) && socketsLine
			);
		}
		case 'buyCrew': {
			const face = crewIn(c, a.card);
			const def = face === null ? null : crewOf(face);
			return say(
				`Hire ${def?.name ?? 'crew'}`,
				'Hire',
				!!def && spend(c, def.cost),
				!!def && def.text,
				'The card goes to your discard pile.'
			);
		}
		case 'swapShipPart':
		case 'swapCrew': {
			const name =
				a.type === 'swapShipPart'
					? shipPartDef(pub.armory[a.slot]!).name
					: faceName(crewIn(c, a.card) ?? -1);
			return say(
				`Swap out ${name}`,
				'Swap',
				`Pay 1 Credits, leaving ${left(c, 1)}.`,
				'It goes under its deck and a new one turns up.'
			);
		}
		case 'clear':
			return say(
				`Clear ${shipPartDef(pub.armory[a.slot]!).name}`,
				'Clear',
				'Free. It goes under the ship part deck and a new one turns up.'
			);
		case 'claim': {
			const names = a.cards.map((x) => RULES.objectives[x.face - 200]?.name ?? 'an objective');
			return names.length
				? say(`Claim ${names.join(' and ')}`, 'Claim', `+${names.length} Prestige.`)
				: say('Claim none', 'Claim none', 'An objective not claimed now must be met again.');
		}
		case 'keepObjectives': {
			const { kept, dropped } = split(c.objectives, c.offered ?? [], a.drop);
			return say(
				`Keep ${kept.map((d) => d.name).join(' and ') || 'the others'}`,
				'Keep',
				...kept.map((d) => `${d.name}: ${d.text}`),
				`Put back ${dropped?.name ?? 'one'}.`
			);
		}
		case 'ready':
			return say(a.fewer ? 'Roll one fewer' : 'Roll the dice', 'Roll');
		case 'done':
			return say('Done', 'Done');
	}
}
