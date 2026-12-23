/**
 * Which glades and forests a tap can use for the plan in hand, and what a tap changes. A choice
 * stays open until it is sent: after picking, every other legal glade is still tappable, so you
 * change your mind with one tap. Pure; the engine checks whatever is sent.
 */
import { isWanderer } from './data.js';
import type { Action, Faction, Move, PlotView, Prompt, PublicView } from '#lib/engine/briarwood.js';
import {
	edictActions,
	edictGlade,
	legalMoves,
	marchLimit,
	marchNext,
	movable,
	moveTargets,
	ofType,
	pickEdict
} from './plan.js';
import {
	crusadeFights,
	crusadeStarts,
	gladeActions,
	stepActions,
	stepChoice
} from './riverfolk.js';
import {
	exposable,
	gladeActions as uwGlades,
	ministerSteps,
	parseMinister,
	trickPairs
} from './underworld.js';
import { BOARDS } from './data.js';
import type { Mode } from './table.types.js';

export interface Plan {
	mode: Mode | null;
	/** A move's origin, picked first. */
	from: number | null;
	/** A march's moves so far (R6.5.2: up to two). */
	moves: Move[];
	/** Overtime: the mill's glade, before its card. */
	mill: number | null;
	draft: Action | null;
}

export const emptyPlan = (): Plan => ({
	mode: null,
	from: null,
	moves: [],
	mill: null,
	draft: null
});

export interface TargetContext {
	pub: PublicView;
	/** Your legal moves; empty when it isn't your turn. */
	legal: Action[];
	/** The question the table asks you, if any. */
	prompt: Prompt | null;
	faction: Faction | null;
	/** The Bird cards on the Edict, spent after the others. */
	birdCards: Set<number>;
	/** Your seat. */
	me: number;
	/** The Corvids' own plots (only they see them). */
	plots: PlotView[];
}

const setupOf = (pub: PublicView) => (pub.phase.type === 'setup' ? pub.phase.step : null);
const glades = (actions: { glade: number }[]) => new Set(actions.map((a) => a.glade));
/** The glades touching a river: where the Company's first warriors may stand (RV11.3). */
const riverGlades = (pub: PublicView) => new Set(BOARDS[pub.board].rivers.flat());

/** Every glade of the map, not the Burrow beside it. */
const mapGlades = (pub: PublicView) => new Set(BOARDS[pub.board].glades.map((_, i) => i));

/** The move in a planned action that moves one group. */
const singleStep = (a: Action | null): Move | null =>
	a && (a.type === 'edictMove' || a.type === 'bootmaker' || a.type === 'raidMove') ? a.step : null;

/** The single moves a two-tap mode offers, or null for every other mode. */
function stepMoves(c: TargetContext, mode: Mode | null): Move[] | null {
	if (mode === 'raidMove') return legalMoves(ofType(c.legal, 'raidMove'));
	if (mode === 'bootmaker' && !isWanderer(c.faction))
		return legalMoves(ofType(c.legal, 'bootmaker'));
	if (mode === 'col-move') return legalMoves(edictActions(c.legal, 'move'));
	if (mode === 'crusade' || mode === 'fundMove')
		return stepActions(c.legal, mode).map((s) => s.step);
	const mm = parseMinister(mode);
	if (mm?.kind === 'move') return ministerSteps(c.legal, mm).map((s) => s.step);
	return null;
}

export function targetsFor(c: TargetContext, p: Plan): Set<number> {
	const { pub, legal } = c;
	if (!legal.length) return new Set();
	if (c.prompt?.type === 'eyrie') return glades(ofType(legal, 'newEyrie'));
	const setup = setupOf(pub);
	if (setup?.type === 'faction') {
		if (setup.faction === 'cult') return glades(ofType(legal, 'placeCult'));
		if (setup.faction === 'duchy') return glades(ofType(legal, 'placeDuchy'));
		if (setup.faction === 'corvid')
			return ofType(legal, 'placeCorvid').length ? mapGlades(pub) : new Set();
		if (setup.faction === 'company')
			return ofType(legal, 'placeCompany').length ? riverGlades(pub) : new Set();
		if (setup.faction !== 'marquise') return glades(ofType(legal, 'placeEyrie'));
		if (!p.mode?.startsWith('works-')) return glades(ofType(legal, 'placeDam'));
		const w = p.mode.slice(6);
		return glades(ofType(legal, 'placeWorks').filter((a) => a.works === w));
	}
	const mode = p.mode;
	if (mode === 'crusade' && p.from === null) return crusadeStarts(legal);
	const steps = stepMoves(c, mode);
	if (steps) {
		const out = moveTargets(steps, p.from);
		const planned = singleStep(p.draft);
		if (p.from === null && planned) for (const to of moveTargets(steps, planned.from)) out.add(to);
		return out;
	}
	const river = gladeActions(legal, mode);
	if (river.length) return new Set(river.map((r) => r.glade));
	const uw = uwGlades(c, mode);
	if (uw.length) return new Set(uw.map((r) => r.glade));
	if (mode === 'trick') return trickGlades(c, p.from);
	if (mode?.startsWith('expose-')) return new Set(exposable(pub, c.me));
	switch (mode) {
		case 'travel':
			return new Set(ofType(legal, 'travel').map((a) => a.to));
		case 'slink':
			return new Set(ofType(legal, 'slink').flatMap((a) => ('glade' in a.to ? [a.to.glade] : [])));
		case 'bootmaker':
			return new Set(ofType(legal, 'bootwalk').map((a) => a.to));
		case 'march': {
			if (p.moves.length >= marchLimit(c.faction)) return new Set();
			const options =
				p.moves.length === 0
					? legalMoves(ofType(legal, 'march'))
					: marchNext(pub, c.faction ?? 'marquise', p.moves);
			return moveTargets(options, p.from);
		}
		case 'battle':
			return glades(ofType(legal, 'battle'));
		case 'warBurrow':
			return glades(ofType(legal, 'warBurrow'));
		case 'tithe':
			return glades(ofType(legal, 'tithe'));
		case 'overtime':
			return glades(ofType(legal, 'overtime'));
		case 'uprise':
			return glades(ofType(legal, 'uprising'));
		case 'stir':
			return glades(ofType(legal, 'stir'));
		case 'raidRecruit':
			return glades(ofType(legal, 'raidRecruit'));
		case 'organise':
			return glades(ofType(legal, 'organise'));
		default:
			break;
	}
	if (mode?.startsWith('build-')) {
		const w = mode.slice(6);
		return glades(ofType(legal, 'build').filter((a) => a.works === w));
	}
	if (mode?.startsWith('col-')) {
		const column = edictActions(legal, mode.slice(4) as 'recruit');
		return new Set(column.map(edictGlade).filter((g): g is number => g !== null));
	}
	return new Set();
}

/** Glades whose plot a Trick can swap: any with a partner, or the partners of the one picked. */
function trickGlades(c: TargetContext, from: number | null): Set<number> {
	const at = (slot: number) => c.plots.find((x) => x.card === slot)?.glade ?? null;
	const out = new Set<number>();
	for (const [a, b] of trickPairs(c.legal)) {
		const ga = at(a);
		const gb = at(b);
		if (ga === null || gb === null) continue;
		if (from === null) out.add(ga).add(gb);
		else if (ga === from) out.add(gb);
		else if (gb === from) out.add(ga);
	}
	return out;
}

export function forestsFor(c: TargetContext, p: Plan): Set<number> {
	if (setupOf(c.pub)?.type === 'faction')
		return new Set(ofType(c.legal, 'placeVagabond').map((a) => a.forest));
	if (p.mode !== 'slink') return new Set();
	return new Set(ofType(c.legal, 'slink').flatMap((a) => ('forest' in a.to ? [a.to.forest] : [])));
}

export function tapForest(c: TargetContext, forest: number): Partial<Plan> {
	if (setupOf(c.pub)?.type === 'faction')
		return { draft: ofType(c.legal, 'placeVagabond').find((a) => a.forest === forest) ?? null };
	return {
		draft:
			ofType(c.legal, 'slink').find(
				(a) => 'forest' in a.to && a.to.forest === forest && !a.allies
			) ?? null
	};
}

/** The plan's changes for a tap on glade `g`. */
export function tapGlade(c: TargetContext, p: Plan, g: number): Partial<Plan> {
	const { pub, legal, faction } = c;
	const mode = p.mode;
	const at = <T extends Action>(actions: T[], more: (a: T) => boolean = () => true) =>
		actions.find((a) => 'glade' in a && a.glade === g && more(a)) ?? null;

	if (c.prompt?.type === 'eyrie') return { draft: at(ofType(legal, 'newEyrie')) };
	const setup = setupOf(pub);
	if (setup?.type === 'faction' && setup.faction === 'cult')
		return { draft: at(ofType(legal, 'placeCult')) };
	if (setup?.type === 'faction' && setup.faction === 'duchy')
		return { draft: at(ofType(legal, 'placeDuchy')) };
	if (setup?.type === 'faction' && setup.faction === 'corvid') {
		const have = p.draft?.type === 'placeCorvid' ? p.draft.glades : [];
		const next = have.includes(g) ? have.filter((x) => x !== g) : [...have, g].slice(0, 3);
		return { draft: next.length ? { type: 'placeCorvid', glades: next } : null };
	}
	if (setup?.type === 'faction' && setup.faction === 'company') {
		const have = p.draft?.type === 'placeCompany' ? p.draft.glades : [];
		const next = have.includes(g) ? have.filter((x) => x !== g) : [...have, g].slice(0, 4);
		return { draft: next.length ? { type: 'placeCompany', glades: next } : null };
	}
	if (setup?.type === 'faction') {
		if (mode?.startsWith('works-'))
			return { draft: at(ofType(legal, 'placeWorks'), (a) => a.works === mode.slice(6)) };
		return { draft: at(ofType(legal, 'placeDam')) ?? at(ofType(legal, 'placeEyrie')) };
	}
	if (!faction) return {};
	if (mode === 'travel')
		return { draft: ofType(legal, 'travel').find((a) => a.to === g && !a.allies) ?? null };
	if (mode === 'slink')
		return {
			draft:
				ofType(legal, 'slink').find((a) => 'glade' in a.to && a.to.glade === g && !a.allies) ?? null
		};
	if (mode === 'bootmaker' && isWanderer(faction))
		return { draft: ofType(legal, 'bootwalk').find((a) => a.to === g && !a.allies) ?? null };

	const mm = parseMinister(mode);
	if (mm?.kind === 'move') {
		const from = p.from;
		if (from === null) return { from: g };
		if (g === from) return { from: null };
		const best = ministerSteps(legal, mm)
			.filter((s) => s.step.from === from && s.step.to === g)
			.sort((a, b) => b.step.count - a.step.count)[0];
		return { from: null, draft: best?.action ?? null };
	}
	if (mode === 'trick') {
		const from = p.from;
		if (from === null) return { from: g };
		if (g === from) return { from: null };
		const at = (slot: number) => c.plots.find((x) => x.card === slot)?.glade ?? null;
		const pair = trickPairs(legal).find(
			([a, b]) => (at(a) === from && at(b) === g) || (at(b) === from && at(a) === g)
		);
		return { from: null, draft: pair ? { type: 'trick', a: pair[0], b: pair[1] } : null };
	}
	if (mode?.startsWith('expose-')) return { from: p.from === g ? null : g, draft: null };
	const uwTap = uwGlades(c, mode).find((r) => r.glade === g);
	if (uwTap) return { draft: uwTap.action };

	const steps = stepMoves(c, mode);
	if (mode === 'crusade' || mode === 'fundMove') {
		const from = p.from;
		if (from === null) {
			const leaves = steps!.some((s) => s.from === g);
			// nowhere to go from there: it can only be the fight
			if (mode === 'crusade' && !leaves) return { draft: crusadeFights(legal, g)[0] ?? null };
			return { from: g, draft: null };
		}
		if (g === from) return { from: null };
		return { from: null, draft: stepChoice(legal, mode, from, g) };
	}
	if (steps || mode === 'march') {
		const planned = steps ? singleStep(p.draft) : null;
		// Another destination for the planned move's origin changes it.
		const retarget =
			p.from === null && planned && moveTargets(steps!, planned.from).has(g) ? planned.from : null;
		const from = p.from ?? retarget;
		if (from === null) return steps ? { from: g, draft: null } : { from: g };
		if (g === from) return { from: null };
		const done = mode === 'march' ? p.moves : [];
		const step: Move = { from, to: g, count: movable(pub, faction, done, from) };
		if (mode === 'march') {
			const moves = [...p.moves, step];
			return { from: null, moves, draft: { type: 'march', moves } };
		}
		if (mode === 'raidMove') return { from: null, draft: { type: 'raidMove', step } };
		if (mode === 'bootmaker') {
			const card = ofType(legal, 'bootmaker')[0]?.card;
			return { from: null, draft: card === undefined ? null : { type: 'bootmaker', card, step } };
		}
		const a = pickEdict(edictActions(legal, 'move'), step.from, c.birdCards, step.to);
		return { from: null, draft: a?.type === 'edictMove' ? { ...a, step } : null };
	}

	const river = gladeActions(legal, mode).find((r) => r.glade === g);
	if (river) return { draft: river.action };
	if (mode === 'uprise') return { draft: at(ofType(legal, 'uprising')) };
	if (mode === 'stir') return { draft: at(ofType(legal, 'stir')) };
	if (mode === 'raidRecruit') return { draft: at(ofType(legal, 'raidRecruit')) };
	if (mode === 'organise') return { draft: at(ofType(legal, 'organise')) };
	if (mode === 'battle') return { draft: at(ofType(legal, 'battle')) };
	if (mode === 'warBurrow') return { draft: at(ofType(legal, 'warBurrow')) };
	if (mode === 'tithe') return { draft: at(ofType(legal, 'tithe')) };
	if (mode === 'overtime') {
		const cards = ofType(legal, 'overtime').filter((a) => a.glade === g);
		return { mill: g, draft: cards.length === 1 ? cards[0] : null };
	}
	if (mode?.startsWith('build-'))
		return { draft: at(ofType(legal, 'build'), (a) => a.works === mode.slice(6)) };
	if (mode?.startsWith('col-'))
		return {
			draft: pickEdict(edictActions(legal, mode.slice(4) as 'recruit'), g, c.birdCards)
		};
	return {};
}
