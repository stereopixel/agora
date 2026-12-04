/**
 * What a move waiting for your confirm says: a title, the details (cost, need, odds, gain, what
 * can't be taken back) and the button's word. Pure. Reads public knowledge and your own cards.
 */
import { type Action } from '#lib/engine/driftwake.js';
import { split } from './ambitions.js';
import { RULES, crewOf, faceName, job, moduleDef, rewards } from './data.js';
import { ABILITY_MODULE, abilityLabel, currentJob, howLabel } from './plan.js';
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
	jobName,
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
			const j = job(id);
			return say(`Take ${j.name} alone`, 'Take it', needs(id), odds(j.dice), `Pays ${rewards(j)}.`);
		}
		case 'negotiate': {
			const id = pub.board[a.slot]!;
			const j = job(id);
			return say(
				`Negotiate ${j.name}`,
				'Negotiate',
				needs(id),
				`To share out: ${j.dice} peril ${j.dice === 1 ? 'die' : 'dice'}, and ${rewards(j)}.`,
				`Negotiation ${pub.negotiated + 1} of ${RULES.negotiations} this turn.`
			);
		}
		case 'swapJob':
			return say(
				`Swap out ${job(pub.board[a.slot]!).name}`,
				'Swap',
				pub.phase === 'holdDock' ? 'Free.' : `Pay 1 Scrip, leaving ${left(c, 1)}.`,
				'It goes under the job deck and a new job turns up.'
			);
		case 'holdDock':
			return say(
				'Hold dock',
				'Hold dock',
				'Draw 2 ambitions and keep 1.',
				`Take 1 Scrip, for ${left(c, -1)}.`,
				'No job this turn: you may replace one for free, then buy.'
			);
		case 'goSolo': {
			const id = currentJob(pub);
			return say(
				`Take ${jobName(pub)} alone`,
				'Go alone',
				'Ends the negotiation: you keep all the pay.',
				id !== null && odds(job(id).dice)
			);
		}
		case 'giveUp':
			return say(
				`Give up on ${jobName(pub)}`,
				'Give up',
				'The job stays on the Board.',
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
				`Launch ${jobName(pub)}`,
				'Launch',
				...(p ? shareLines(c, p.shares) : []),
				`${who(c, a.order[0])} ${a.order[0] === c.me ? 'go' : 'goes'} first on the floor.`,
				'The terms bind and the peril dice are rolled.'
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
			const m = pub.players[c.me].modules.find(
				(id) => moduleDef(id).ability === ABILITY_MODULE[a.ability.type]
			);
			const label = abilityLabel(a.ability);
			return say(
				`Use ${m === undefined ? 'the module' : moduleDef(m).name}`,
				'Use',
				label !== 'use' && `${label[0].toUpperCase()}${label.slice(1)}.`,
				m !== undefined && moduleDef(m).text
			);
		}
		case 'hire': {
			const face = crewIn(c, a.card);
			const crew = face !== null && !!crewOf(face);
			const cost = crew ? '1 Renown' : `${1 + pub.mercRound + (pub.run?.hired ?? 0)} Scrip`;
			const how = face === null ? 'Play' : howLabel(face, a.how, c.face);
			return say(
				`Hire ${face === null ? 'a hand' : faceName(face)}`,
				'Hire',
				`Costs ${cost} out of your share; nothing if the job fails.`,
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
				`Draw from the ${a.crew ? 'crew' : 'module'} deck`,
				'Draw',
				a.crew ? 'A crew card for your deck.' : 'A random module to install.'
			);
		case 'bonusKeep': {
			const [, m, card] = pub.bonus ?? [0, null, null];
			const what = m !== null ? moduleDef(m).name : card ? faceName(card.face) : 'it';
			if (!a.keep) return say(`Put ${what} back`, 'Put back', 'It goes under its deck.');
			return say(
				`Keep ${what}`,
				'Keep',
				m !== null ? moduleDef(m).text : cardText(card?.face ?? null),
				m !== null && added(m),
				m !== null && fullSockets(c) && socketsLine
			);
		}
		case 'remove': {
			const id = pub.players[c.me].modules[a.module];
			return say(
				`Remove ${moduleDef(id).name}`,
				'Remove',
				'It leaves the game. The cards it added stay in your deck.'
			);
		}
		case 'buyModule': {
			const id = pub.yard[a.slot]!;
			const m = moduleDef(id);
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
		case 'swapModule':
		case 'swapCrew': {
			const name =
				a.type === 'swapModule'
					? moduleDef(pub.yard[a.slot]!).name
					: faceName(crewIn(c, a.card) ?? -1);
			return say(
				`Swap out ${name}`,
				'Swap',
				`Pay 1 Scrip, leaving ${left(c, 1)}.`,
				'It goes under its deck and a new one turns up.'
			);
		}
		case 'clear':
			return say(
				`Clear ${moduleDef(pub.yard[a.slot]!).name}`,
				'Clear',
				'Free. It goes under the module deck and a new one turns up.'
			);
		case 'claim': {
			const names = a.cards.map((x) => RULES.ambitions[x.face - 200]?.name ?? 'an ambition');
			return names.length
				? say(`Claim ${names.join(' and ')}`, 'Claim', `+${names.length} Renown.`)
				: say('Claim none', 'Claim none', 'An ambition not claimed now must be met again.');
		}
		case 'keepAmbitions': {
			const { kept, dropped } = split(c.ambitions, c.offered ?? [], a.drop);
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
