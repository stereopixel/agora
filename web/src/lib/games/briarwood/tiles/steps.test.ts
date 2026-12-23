import { describe, expect, test } from 'bun:test';
import views from '#lib/design/briarwood-views.json';
import type { Action, Minister, PublicView } from '#lib/engine/briarwood.js';
import { onBoard } from '../board-acts.js';
import { ministerItem, ranksOf } from '../ministers.js';
import { ofType } from '../plan.js';
import { crusadeEnds, crusadeFights, crusadeStarts } from '../riverfolk.js';
import { tapGlade, targetsFor } from '../targets.js';
import { riteChoices, ritesOf } from '../turn/rites.js';
import { nextLabel } from '../turn/pending.js';
import { turnTrack } from '../track.js';
import { actionTiles } from './index.js';
import { TURN_PLAN, stepOf } from './steps.js';

const all = views as unknown as Record<string, { me: number; public: PublicView; legal: Action[] }>;
const tilesOf = (key: string, legal = all[key].legal) =>
	actionTiles({
		pub: all[key].public,
		me: all[key].me,
		legal,
		mode: null,
		draft: null,
		busy: false,
		pick: () => {},
		choose: () => {}
	});
const step = (key: string) => stepOf(all[key].public, all[key].me);

describe('the step whose actions are out', () => {
	test('each faction’s own', () => {
		expect(step('conspire')?.id).toBe('conspire');
		expect(step('reveal')?.id).toBe('reveal');
		expect(step('rites')?.id).toBe('rites');
		expect(step('parliament')?.id).toBe('parliament');
		expect(step('sway')?.id).toBe('sway');
		expect(step('duchy')).toMatchObject({ id: 'assembly', left: 2 });
		expect(step('prices')?.id).toBe('prices');
		expect(step('raids')?.id).toBe('raids');
		expect(step('uprising')?.id).toBe('rise');
		expect(step('plots')?.id).toBe('birdsong');
	});

	test('no step while another plays, and a plan of the turn instead', () => {
		const v = all.duchy;
		expect(stepOf(v.public, (v.me + 1) % v.public.players.length)).toBeNull();
		for (const plan of Object.values(TURN_PLAN)) expect(plan.length).toBeGreaterThan(20);
	});

	test('whatever can be done now belongs to the step that is out, in every sample', () => {
		for (const key of Object.keys(all)) {
			const now = step(key)?.id;
			for (const t of tilesOf(key))
				if (!t.why && t.step !== undefined) expect(`${key}: ${t.step}`).toBe(`${key}: ${now}`);
		}
	});

	test('the bar’s track follows the engine’s steps', () => {
		const now = (key: string) =>
			turnTrack(all[key].public)
				.find((p) => p.state === 'now')
				?.steps?.find((s) => s.state === 'now')?.label;
		expect(now('duchy')).toBe('Assembly');
		expect(now('parliament')).toBe('Parliament');
		expect(now('sway')).toBe('Sway');
		expect(now('plots')).toBe('Flip');
		expect(now('prices')).toBe('Prices');
	});

	test('moving on says where to', () => {
		const next = (key: string, f: 'duchy' | 'company' | 'corvid') =>
			nextLabel(all[key].public.turn!.stage, f, all[key].public);
		expect(next('parliament', 'duchy')).toBe('On to the Sway');
		expect(next('prices', 'company')).toBe('Keep these prices');
		expect(next('plots', 'corvid')).toBe('No more flips');
	});
});

describe('the ministers', () => {
	test('three ranks of three, one button each over all they can do', () => {
		const d = all.sway.public.duchy!;
		const ranks = ranksOf(d);
		expect(ranks.map((r) => r.ministers.length)).toEqual([3, 3, 3]);
		const open = (m: Minister) => ministerItem(m, tilesOf('sway'), null, () => {});
		const swayable = new Set(ofType(all.sway.legal, 'sway').map((a) => a.minister));
		expect(swayable.size).toBeGreaterThan(0);
		for (const m of ranks.flatMap((r) => r.ministers)) expect(!!open(m)).toBe(swayable.has(m));
	});

	test('pressing one hands over its actions, listed nowhere else', () => {
		let asked: string[] = [];
		const m = ofType(all.parliament.legal, 'minister')[0].minister;
		ministerItem(m, tilesOf('parliament'), null, (_t, ids) => (asked = ids))!.onclick!();
		expect(asked.length).toBeGreaterThan(0);
		for (const id of asked) expect(onBoard(id, true) && onBoard(id, false)).toBe(true);
	});
});

describe('the Cult', () => {
	const { public: pub, legal } = all.rites;

	test('a shown card offers only the rituals the engine takes for it', () => {
		for (const c of pub.cult!.revealed) {
			const mine = ofType(legal, 'ritual').filter((a) => a.card === c.card);
			const choices = riteChoices(pub, legal, c.card);
			expect(choices.length).toBe(new Set(mine.map((a) => a.ritual.type)).size);
			expect(ofType(ritesOf(legal, c.card), 'ritual')).toEqual(mine);
		}
	});

	test('one Crusade: fight where it stands, or march out and choose at the end', () => {
		const fight = (glade: number, defender: number): Action => ({
			type: 'crusade',
			glade,
			defender,
			step: null
		});
		const march = (defender: number | null): Action => ({
			type: 'crusade',
			glade: 5,
			defender,
			step: { from: 2, to: 5, count: 1 }
		});
		const moves = [fight(2, 0), fight(3, 0), march(null), march(1)];
		expect([...crusadeStarts(moves)].sort()).toEqual([2, 3]);
		expect(crusadeFights(moves, 2)).toEqual([moves[0]] as never);
		expect(crusadeEnds(moves, moves[2])).toEqual([moves[2], moves[3]] as never);
		expect(crusadeEnds(moves, moves[0])).toEqual([]);
		const c = {
			pub: all.conspire.public,
			me: all.conspire.me,
			legal: moves,
			faction: 'cult'
		} as never;
		const plan = { mode: 'crusade', from: null, moves: [], mill: null, draft: null } as never;
		expect([...targetsFor(c, plan)].sort()).toEqual([2, 3]);
		// only a fight there: it is planned at once; a way out: where to comes next
		expect(tapGlade(c, plan, 3)).toEqual({ draft: moves[1] });
		expect(tapGlade(c, plan, 2)).toMatchObject({ from: 2 });
	});
});
