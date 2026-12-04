/**
 * What a planned move says before it is sent: a headline naming what and where, the details
 * (forces, cost, gain), the button's words, the cards it uses and what to draw on the board.
 * Pure, tested on the design views. Only public knowledge and your own cards are read.
 */
import type {
	Action,
	Building,
	CardView,
	EdictSlot,
	Faction,
	Move,
	PublicView,
	Token
} from '#lib/engine/briarwood.js';
import {
	BOARDS,
	CHARACTER,
	COLUMN_NAME,
	FACTION_BLURB,
	FACTION_SHORT,
	ITEM_NAME,
	LORD_NAME,
	LORD_TEXT,
	RULES,
	SUIT_NAME,
	UNREST,
	WORKS,
	WORKS_NAME,
	cardOf,
	cardText,
	questOf
} from './data.js';
import { atRisk, disgraceCost, recruitShort, stuckLine } from './edict.js';
import { WARRIOR_FACTIONS, forestLabel } from './board.logic.js';
import { ruler } from './model.js';
import { battleNotes, hostileGround, moveNotes, strikeNotes, walkNotes } from './warnings.js';

export interface DraftContext {
	pub: PublicView;
	me: number;
	hand: CardView[];
	/** The Alliance's supporters (empty for everyone else). */
	pile: CardView[];
	name: (seat: number) => string;
}

/** What a planned move draws on the board. */
export interface Marks {
	/** The glades chosen. */
	glades: number[];
	forest: number | null;
	/** A building shown where it would go. */
	build: { glade: number; building: Building } | null;
	token: { glade: number; token: Token } | null;
	/** Warriors that would arrive. */
	add: { glade: number; n: number }[];
	/** Warriors or pieces that would be paid or removed there ("−2"). */
	spend: { glade: number; n: number }[];
	battle: { glade: number; defender: number } | null;
	moves: Move[];
}

export interface Description {
	title: string;
	lines: string[];
	confirm: string;
	/** The cards it uses, for showing their faces. */
	faces: CardView[];
	marks: Marks;
}

export const noMarks = (): Marks => ({
	glades: [],
	forest: null,
	build: null,
	token: null,
	add: [],
	spend: [],
	battle: null,
	moves: []
});

/** The ids of the cards a move names from your hand or supporters. */
export function cardsIn(a: Action): number[] {
	switch (a.type) {
		case 'keepThree':
			return a.back;
		case 'discard':
		case 'edict':
		case 'purge':
		case 'trim':
			return a.cards.map((c) => c.card);
		case 'uprising':
		case 'stir':
			return a.supporters.map((c) => c.card);
		case 'ambush':
		case 'mend':
		case 'overtime':
		case 'hawk':
		case 'drill':
			return [a.card.card];
		case 'takeDominance':
			return [a.pay.card];
		case 'craft':
		case 'activate':
		case 'rally':
		case 'outcry':
		case 'aid':
		case 'coalition':
		case 'grandClaim':
		case 'rob':
		case 'exchange':
		case 'tithe':
		case 'eavesdrop':
		case 'warBurrow':
		case 'bootmaker':
		case 'bootwalk':
			return [a.card];
		default:
			return [];
	}
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const glade = (g: number) => `glade ${g + 1}`;
const glades = (gs: number[]) => {
	const u = [...new Set(gs)].map((g) => g + 1);
	return u.length === 1
		? `glade ${u[0]}`
		: `glades ${u.slice(0, -1).join(', ')} and ${u[u.length - 1]}`;
};
/** How often each glade is named. */
const tally = (gs: number[]) =>
	[...new Set(gs)].map((g) => ({ glade: g, n: gs.filter((x) => x === g).length }));

export function describeDraft(a: Action, ctx: DraftContext): Description {
	const { pub, me, name } = ctx;
	const faction: Faction | null = pub.players[me]?.faction ?? null;
	const known = [
		...ctx.hand,
		...ctx.pile,
		...pub.available,
		...pub.discard,
		...(pub.players[me]?.area ?? [])
	];
	const view = (card: number, face: number | null = null): CardView => ({
		card,
		face: face ?? known.find((c) => c.card === card)?.face ?? null
	});
	const cardName = (card: number, face: number | null = null) => {
		const f = view(card, face).face;
		return (f !== null && cardOf(f)?.name) || 'a card';
	};
	/** The cards named with their faces, as the action carries them where it does. */
	const carried = new Map<number, number>();
	if ('cards' in a) for (const c of a.cards) if (typeof c === 'object') carried.set(c.card, c.face);
	if ('supporters' in a) for (const c of a.supporters) carried.set(c.card, c.face);
	if ('card' in a && typeof a.card === 'object') carried.set(a.card.card, a.card.face);
	if ('pay' in a) carried.set(a.pay.card, a.pay.face);
	if ('face' in a && 'card' in a && typeof a.card === 'number' && a.face !== null)
		carried.set(a.card, a.face);
	const faces = cardsIn(a).map((c) => view(c, carried.get(c) ?? null));
	const named = () => faces.map((c) => cardName(c.card, c.face)).join(', ');

	const out = (
		title: string,
		confirm: string,
		lines: (string | false | null | undefined)[] = [],
		marks: Partial<Marks> = {}
	): Description => ({
		title,
		confirm,
		lines: lines.filter((l): l is string => !!l),
		faces,
		marks: { ...noMarks(), ...marks }
	});

	const warriors = (f: Faction | null, g: number) => {
		const i = f ? WARRIOR_FACTIONS.indexOf(f) : -1;
		return i < 0 ? 0 : pub.glades[g].warriors[i];
	};
	const forces = (seat: number, g: number) => {
		const f = pub.players[seat]?.faction ?? null;
		if (f === 'vagabond') return 'the Vagabond';
		const mine = pub.glades[g].buildings.filter(
			(b) =>
				(f === 'marquise' && (b === 'mill' || b === 'workshop' || b === 'lodge')) ||
				(f === 'eyrie' && b === 'eyrie') ||
				(f === 'alliance' && b === 'den')
		);
		const tokens = pub.glades[g].tokens.filter(
			(t) => (f === 'marquise' && t !== 'unrest') || (f === 'alliance' && t === 'unrest')
		);
		return [plural(warriors(f, g), 'warrior'), ...mine, ...tokens].join(', ');
	};
	const battle = (g: number, defender: number, confirm: string, extra: string[] = []) =>
		out(
			`Battle ${name(defender)} in ${glade(g)}`,
			confirm,
			[
				`Yours there: ${forces(me, g)}.`,
				`Theirs: ${forces(defender, g)}.`,
				...extra,
				...battleNotes(pub, me, g, defender)
			],
			{ glades: [g], battle: { glade: g, defender } }
		);
	const moveLine = (m: Move) =>
		`Move ${m.count} of the ${plural(warriors(faction, m.from), 'warrior')} in ${glade(m.from)} to ${glade(m.to)}.`;
	const edict = (s: EdictSlot) =>
		`Edict ${COLUMN_NAME[s.column]}: ${s.card === null ? 'a Steward' : cardName(s.card, pub.edict.flatMap((c) => c.cards).find((c) => c.card === s.card)?.face ?? null)}.`;
	/** What stirring leaves toward an uprising in that glade (R8.4.1.II). */
	const uprisingLeft = (s: Extract<Action, { type: 'stir' }>) => {
		const suit = pub.glades[s.glade].suit;
		if (!pub.alliance?.dens.includes(suit)) return null;
		const spent = new Set(s.supporters.map((c) => c.card));
		const left = ctx.pile.filter((c) => {
			const of = c.face === null ? undefined : cardOf(c.face)?.suit;
			return !spent.has(c.card) && (of === suit || of === 'bird');
		}).length;
		return left < 2
			? `Leaves ${plural(left, 'supporter')} for ${SUIT_NAME[suit]}: rising up there takes 2.`
			: null;
	};
	const oneAction = faction === 'marquise' && pub.turn ? 'Uses 1 of your actions.' : null;

	switch (a.type) {
		case 'pick':
			return out(`Play the ${FACTION_SHORT[a.faction]}`, 'Take this faction', [
				FACTION_BLURB[a.faction],
				'Your faction for the whole game.'
			]);
		case 'character':
			return out(`Play the ${CHARACTER[a.character].name}`, 'Take this character', [
				`${CHARACTER[a.character].special}: ${CHARACTER[a.character].text}`,
				`Starts with ${CHARACTER[a.character].items.map((i) => ITEM_NAME[i].toLowerCase()).join(', ')}.`,
				'Items pay for actions: boots move, a sword fights, a torch explores or does the special.'
			]);
		case 'lord':
			return out(`Serve the ${LORD_NAME[a.lord]}`, 'Choose this lord', [
				LORD_TEXT[a.lord].text,
				`Stewards: ${LORD_TEXT[a.lord].stewards.map((c) => COLUMN_NAME[c]).join(' and ')}.`
			]);
		case 'placeDam':
			return out(
				`Place the dam in ${glade(a.glade)}`,
				'Place the dam',
				['Only you may place pieces there.'],
				{ glades: [a.glade], token: { glade: a.glade, token: 'dam' } }
			);
		case 'placeWorks':
			return out(
				`Place the ${WORKS_NAME[a.works].toLowerCase()} in ${glade(a.glade)}`,
				`Place ${WORKS_NAME[a.works].toLowerCase()}`,
				[],
				{ glades: [a.glade], build: { glade: a.glade, building: a.works } }
			);
		case 'placeEyrie':
		case 'newEyrie': {
			const n = a.type === 'placeEyrie' ? 6 : 3;
			return out(
				`An eyrie in ${glade(a.glade)}`,
				`Eyrie in glade ${a.glade + 1}`,
				[`Places an eyrie and ${n} warriors.`],
				{
					glades: [a.glade],
					build: { glade: a.glade, building: 'eyrie' },
					add: [{ glade: a.glade, n }]
				}
			);
		}
		case 'placeVagabond':
			return out(
				'Start in this forest',
				'Start here',
				[`${forestLabel(BOARDS[pub.board], a.forest)}.`],
				{ forest: a.forest }
			);
		case 'keepThree':
			return out('Put two cards back', 'Put these back', [`Back on the deck: ${named()}.`]);
		case 'next':
			return out('Move on', 'Move on');
		case 'craft': {
			const d = faces[0].face !== null ? cardOf(faces[0].face) : undefined;
			return out(
				`Craft ${cardName(a.card, a.face)}`,
				'Craft it',
				[d && cardText(d), a.glades.length > 0 && `Uses crafting pieces in ${glades(a.glades)}.`],
				{ glades: [...new Set(a.glades)] }
			);
		}
		case 'activate': {
			const suit = a.face === null ? undefined : cardOf(a.face)?.suit;
			const held = pub.glades.filter((g) => g.suit === suit && ruler(g) === faction).length;
			return out(`Play ${cardName(a.card, a.face)}`, 'Play it', [
				'It does not win now: you win if you meet its goal at the start of a Dawn of yours.',
				suit === 'bird'
					? 'Goal: rule two glades in opposite corners.'
					: suit && `Goal: rule three ${SUIT_NAME[suit]} glades (you rule ${held} now).`,
				'You score no more points, and it can’t be taken back.'
			]);
		}
		case 'takeDominance':
			return out(`Take ${cardName(a.card)}`, 'Take it', [`You pay ${named()}.`]);
		case 'grandClaim': {
			const n = pub.glades.filter((g) => g.ruler === faction).length;
			return out('Grand Claim', 'Claim', [
				`Discard it to score ${plural(n, 'point')}, one per glade you rule.`
			]);
		}
		case 'rob':
			return out(`Rob ${name(a.target)}`, 'Rob', [
				'Take a random card from their hand; they score 1.'
			]);
		case 'exchange':
			return out(`Exchange with ${name(a.target)}`, 'Exchange', [
				'You draw a card, then they draw one.'
			]);
		case 'eavesdrop':
			return out(`Look at ${name(a.target)}’s hand`, 'Look at hand');
		case 'tithe':
			return out(
				`Tithe from ${glade(a.glade)}`,
				`Tithe glade ${a.glade + 1}`,
				['Remove one of your warriors there and draw a card.'],
				{ glades: [a.glade], spend: [{ glade: a.glade, n: 1 }] }
			);
		case 'warBurrow':
			return battle(a.glade, a.defender, `Battle glade ${a.glade + 1}`, ['From War Burrow.']);
		case 'battle': {
			const cost =
				faction === 'vagabond'
					? 'Exhausts a sword.'
					: faction === 'alliance'
						? 'Uses a night raid.'
						: oneAction;
			return battle(a.glade, a.defender, `Battle glade ${a.glade + 1}`, cost ? [cost] : []);
		}
		case 'edictBattle':
			return battle(a.glade, a.defender, `Battle glade ${a.glade + 1}`, [edict(a.slot)]);
		case 'bootmaker':
		case 'raidMove':
		case 'edictMove':
			return out(
				`Move ${a.step.count} to ${glade(a.step.to)}`,
				`Move ${a.step.count}`,
				[
					moveLine(a.step),
					a.type === 'edictMove' && edict(a.slot),
					a.type === 'raidMove' && 'Uses a night raid.',
					...moveNotes(pub, me, [a.step])
				],
				{ glades: [a.step.to], moves: [a.step] }
			);
		case 'march': {
			const n = a.moves.reduce((s, m) => s + m.count, 0);
			const last = a.moves[a.moves.length - 1];
			return out(
				a.moves.length === 1 ? `March ${n} to ${glade(last.to)}` : `March: ${a.moves.length} moves`,
				`March ${n}`,
				[...a.moves.map(moveLine), oneAction, ...moveNotes(pub, me, a.moves)],
				{ glades: [...new Set(a.moves.map((m) => m.to))], moves: a.moves }
			);
		}
		case 'timber':
			return out(
				`Timber to ${glades(a.glades)}`,
				'Place timber',
				[`${a.glades.length} timber, fewer than your mills.`],
				{ glades: [...new Set(a.glades)] }
			);
		case 'recruit':
			return out(
				`Recruit ${plural(a.glades.length, 'warrior')}`,
				`Recruit ${a.glades.length}`,
				[`One per lodge: ${glades(a.glades)}.`, 'Once a turn.', oneAction],
				{ glades: [...new Set(a.glades)], add: tally(a.glades) }
			);
		case 'raidRecruit':
			return out(
				`Recruit in ${glade(a.glade)}`,
				'Recruit 1',
				['One warrior at your den. Uses a night raid.'],
				{ glades: [a.glade], add: [{ glade: a.glade, n: 1 }] }
			);
		case 'build': {
			const k = WORKS.indexOf(a.works);
			const built = pub.marquise?.built[k] ?? 0;
			const word = WORKS_NAME[a.works].toLowerCase();
			return out(
				`Build a ${word} in ${glade(a.glade)}`,
				`Build ${word}`,
				[
					a.timber.length
						? `Costs ${a.timber.length} timber from ${glades(a.timber)}.`
						: 'Costs no timber.',
					`Scores ${plural(RULES.worksPoints[k][built] ?? 0, 'point')}.`,
					oneAction
				],
				{
					glades: [a.glade],
					build: { glade: a.glade, building: a.works },
					spend: tally(a.timber)
				}
			);
		}
		case 'overtime':
			return out(
				`Overtime in ${glade(a.glade)}`,
				'Add timber',
				[`Spend ${named()} to put 1 timber at that mill.`, oneAction],
				{ glades: [a.glade], token: { glade: a.glade, token: 'timber' } }
			);
		case 'hawk':
			return out('One more action', 'Spend the Bird card', [`Spends ${named()}.`]);
		case 'discard':
			return out(`Discard ${plural(a.cards.length, 'card')}`, 'Discard', [`${named()}.`]);
		case 'ambush':
			return out(`Ambush with ${named()}`, 'Ambush', ['Two hits before the roll.']);
		case 'decline':
			return out('Hold back', 'Hold back');
		case 'effects':
			return out('Use battle cards', 'Done');
		case 'losses':
			return out(`Lose ${[...a.buildings, ...a.tokens].join(', ')}`, 'Lose these');
		case 'mend':
			return out(`Save your warriors with ${named()}`, 'Save them', ['They go to the dam.']);
		case 'edict': {
			const risk = atRisk(pub, me, a.cards);
			return out(`Add ${plural(a.cards.length, 'card')} to the Edict`, 'Add to the Edict', [
				...a.cards.map((c) => `${cardName(c.card, c.face)} → ${COLUMN_NAME[c.column]}.`),
				...risk.adding.map((l) => `Warning, can’t be done as things stand: ${l}`),
				...risk.placed.map((l) => `Already on your Edict, can’t be done now: ${l}`),
				risk.adding.length + risk.placed.length > 0 &&
					'If still impossible when you reach it, you fall into disgrace. Earlier columns may fix it.'
			]);
		}
		case 'edictRecruit': {
			const short = recruitShort(pub);
			const n = short ? short.left : pub.eyrie?.lord === 'orator' ? 2 : 1;
			return out(
				`Recruit in ${glade(a.glade)}`,
				short ? 'Recruit, then disgrace' : `Recruit ${n}`,
				[
					short &&
						`Warning: only ${plural(short.left, 'warrior')} left in your supply, not ${short.need}. This puts you in disgrace.`,
					short && disgraceCost(pub, me).text,
					`${plural(n, 'warrior')} at your eyrie.`,
					edict(a.slot)
				],
				{ glades: [a.glade], add: [{ glade: a.glade, n }] }
			);
		}
		case 'edictBuild':
			return out(`Build an eyrie in ${glade(a.glade)}`, 'Build eyrie', [edict(a.slot)], {
				glades: [a.glade],
				build: { glade: a.glade, building: 'eyrie' }
			});
		case 'disgrace':
			return out('Fall into disgrace', 'Fall into disgrace', [
				stuckLine(pub, me),
				disgraceCost(pub, me).text,
				'The Edict is cleared but for new Stewards, you choose a new lord and your Day ends.'
			]);
		case 'uprising': {
			const suit = pub.glades[a.glade].suit;
			const n = pub.glades.filter((g) => g.suit === suit && g.tokens.includes('unrest')).length;
			return out(
				`Rise up in ${glade(a.glade)}`,
				`Rise up in glade ${a.glade + 1}`,
				[
					`Spends ${named()}.`,
					'Removes every enemy piece there.',
					`Places a den, ${plural(n, 'warrior')} and a captain.`
				],
				{
					glades: [a.glade],
					build: { glade: a.glade, building: 'den' },
					add: [{ glade: a.glade, n }]
				}
			);
		}
		case 'stir': {
			const placed = UNREST - (pub.alliance?.unrest ?? UNREST);
			return out(
				`Stir unrest in ${glade(a.glade)}`,
				'Stir unrest',
				[
					`Spends ${named()}.`,
					a.supporters.length > (RULES.unrestCost[placed] ?? 0) &&
						'One more than the track shows: an enemy has three warriors there.',
					`Scores ${plural(RULES.unrestPoints[placed] ?? 0, 'point')}.`,
					uprisingLeft(a)
				],
				{ glades: [a.glade], token: { glade: a.glade, token: 'unrest' } }
			);
		}
		case 'rally':
			return out('Rally a supporter', 'Rally', [`${named()} joins your supporters.`]);
		case 'drill':
			return out('Drill a captain', 'Drill', [
				`Spends ${named()}.`,
				'A warrior from your supply becomes a captain.'
			]);
		case 'organise':
			return out(
				`Organise in ${glade(a.glade)}`,
				`Organise glade ${a.glade + 1}`,
				['A warrior there becomes unrest. Uses a night raid.'],
				{
					glades: [a.glade],
					spend: [{ glade: a.glade, n: 1 }],
					token: { glade: a.glade, token: 'unrest' }
				}
			);
		case 'outcry':
			return out('Give the Alliance a card', 'Give this card', [`${named()}.`]);
		case 'noMatch':
			return out('Show your hand', 'Show my hand');
		case 'purge':
			return out('Lose supporters', 'Discard them', [
				a.cards.length ? `${named()}.` : 'None match.'
			]);
		case 'trim':
			return out(`Discard ${plural(a.cards.length, 'supporter')}`, 'Discard', [`${named()}.`]);
		case 'allies':
			return out(
				a.faction ? `Fight beside the ${FACTION_SHORT[a.faction]}` : 'Fight alone',
				a.faction ? 'Fight together' : 'Fight alone'
			);
		case 'travel':
		case 'bootwalk':
		case 'slink': {
			const to = a.type === 'slink' ? a.to : { glade: a.to };
			const where = 'glade' in to ? glade(to.glade) : 'a forest';
			return out(
				a.type === 'slink' ? `Slink to ${where}` : `Move to ${where}`,
				a.type === 'slink' ? 'Slink there' : 'Move there',
				[
					...('glade' in to
						? walkNotes(
								pub,
								to.glade,
								a.type === 'slink' ||
									(a.type === 'bootwalk' && !hostileGround(pub, to.glade).length),
								a.allies?.faction ?? null
							)
						: [a.type === 'travel' && 'Exhausts boots.']),
					a.allies &&
						`With ${plural(a.allies.count, 'warrior')} of the ${FACTION_SHORT[a.allies.faction]}.`
				],
				'glade' in to ? { glades: [to.glade] } : { forest: to.forest }
			);
		}
		case 'explore': {
			const at = pub.vagabond?.place;
			return out(
				'Explore the ruin',
				'Explore',
				['Exhausts a torch. Take the item and score 1.'],
				at && 'glade' in at ? { glades: [at.glade] } : {}
			);
		}
		case 'aid': {
			const item = pub.vagabond?.items[a.item]?.item;
			return out(`Aid ${name(a.target)}`, 'Give aid', [
				`Give them ${cardName(a.card)}.`,
				item && `Exhausts your ${ITEM_NAME[item].toLowerCase()}.`,
				a.take ? `Take their ${ITEM_NAME[a.take].toLowerCase()}.` : 'Take nothing back.'
			]);
		}
		case 'quest': {
			const face = pub.vagabond?.quests.find((c) => c.card === a.card)?.face ?? null;
			const q = face !== null ? questOf(face) : undefined;
			const n =
				(pub.vagabond?.done.filter((c) => c.face !== null && questOf(c.face)?.suit === q?.suit)
					.length ?? 0) + 1;
			return out(q ? q.name : 'Quest', a.draw ? 'Draw 2' : `Score ${n}`, [
				q && `Exhausts ${q.items.map((i) => ITEM_NAME[i].toLowerCase()).join(' and ')}.`,
				a.draw
					? 'Reward: draw 2 cards.'
					: `Reward: ${plural(n, 'point')} for your ${q ? SUIT_NAME[q.suit] : ''} quests.`
			]);
		}
		case 'strike': {
			const f = pub.players[a.target]?.faction;
			const what = a.building ?? a.token ?? 'warrior';
			const at = pub.vagabond?.place;
			return out(
				`Strike ${name(a.target)}’s ${what}`,
				'Strike',
				[
					`Exhausts a crossbow. Removes a ${f ? FACTION_SHORT[f] : ''} ${what}.`,
					...(at && 'glade' in at ? strikeNotes(pub, a.target, what, at.glade) : [])
				],
				at && 'glade' in at ? { glades: [at.glade] } : {}
			);
		}
		case 'repair': {
			const item = pub.vagabond?.items[a.item]?.item;
			return out(`Repair your ${item ? ITEM_NAME[item].toLowerCase() : 'item'}`, 'Repair', [
				'Exhausts a hammer.'
			]);
		}
		case 'lift':
			return out(`Lift from ${name(a.target)}`, 'Lift a card', [
				'Exhausts a torch. Take a random card.'
			]);
		case 'oddJobs':
			return out(`Take ${cardName(a.card)}`, 'Take it', ['Exhausts a torch.']);
		case 'lieLow':
			return out('Lie low', 'Lie low', ['Repairs the items picked. Your Day then ends.']);
		case 'coalition':
			return out(`Join ${name(a.partner)}`, 'Form coalition', [
				'You stop scoring; if they win, you win.'
			]);
		case 'refresh':
			return out(`Refresh ${plural(a.items.length, 'item')}`, 'Refresh');
		case 'damage':
			return out('Take the hits', 'Damage', [
				a.allies > 0 && `Allies take ${plural(a.allies, 'hit')}.`
			]);
		case 'capacity':
			return out('Leave items behind', 'Leave behind');
	}
}
