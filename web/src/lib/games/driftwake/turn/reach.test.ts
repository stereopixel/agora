/** Every legal move in every sample state can be made with the table's controls. */
import { describe, expect, test } from 'bun:test';
import views from '#lib/design/driftwake-views.json' with { type: 'json' };
import type { Action, PrivateView, PublicView, Shown } from '#lib/engine/driftwake.js';
import { answers, askedChooser } from '../asked.logic.js';
import { abilities, ofType } from '../plan.js';
import { bestReady, handOn, promptButtons } from '../words.js';
import { barButtons } from './bar.js';
import { answersFor, type Subject } from './subject.js';
import { cardChoices, faceOf, mercChoices, partChoices } from './taps.js';

const key = (a: Action) => JSON.stringify(a);

function reachable(pub: PublicView, priv: PrivateView, legal: Action[]): Set<string> {
	const me = priv.seat;
	const mine = pub.players[me];
	const face = (card: number) => faceOf(pub, priv, card);
	const prompt = pub.run?.prompts[0] ?? null;
	const asked = askedChooser({
		pub,
		priv,
		mine,
		legal,
		prompt,
		myPrompt: prompt?.seat === me,
		faceOf: face
	});
	const q = answers(asked);
	const hand = handOn(legal, (s) => `Seat ${s}`);
	const out: Action[] = [];
	const bar = barButtons({
		confirm: null,
		chooser: false,
		subject: [],
		terms: ofType(legal, 'propose').length ? true : null,
		legal,
		buttons: asked ? q.buttons : promptButtons(legal),
		handOn: asked ? null : hand
	});
	for (const b of bar) {
		if (b.do === 'send' || b.do === 'press') out.push(b.action);
		if (b.do === 'choose') out.push(...b.chooser.choices.map((c) => c.action));
	}
	out.push(...(q.list?.choices.map((c) => c.action) ?? []));
	const subjects: Subject[] = [
		...pub.board.map((_, slot): Subject => ({ kind: 'contract', slot })),
		...pub.armory.map((_, slot): Subject => ({ kind: 'part', slot })),
		...pub.crewRow.map((c): Subject => ({ kind: 'crew', card: c.card }))
	];
	for (const s of subjects) out.push(...answersFor(pub, legal, s).map((a) => a.action));
	const ways = (cs: { choices: { action: Action }[] }) =>
		out.push(...cs.choices.map((c) => c.action));
	priv.hand.forEach((c: Shown) => ways(cardChoices(legal, c.card, c.face, face)));
	pub.mercRow.forEach((c) => ways(mercChoices(pub, legal, c.card, face)));
	abilities(legal, mine.shipParts).forEach((a) =>
		ways(partChoices(legal, mine.shipParts, a.shipPart))
	);
	return new Set(out.map(key));
}

/** Made on a proposal card, or composed in the terms form. */
const ON_THE_TABLE = new Set<Action['type']>(['propose', 'accept', 'decline', 'launch']);

describe('every legal move has a control', () => {
	for (const [name, v] of Object.entries(views))
		test(name, () => {
			const legal = v.legal as unknown as Action[];
			const can = reachable(
				v.public as unknown as PublicView,
				v.private as unknown as PrivateView,
				legal
			);
			const lost = legal.filter(
				(a) =>
					!ON_THE_TABLE.has(a.type) &&
					!can.has(key(a)) &&
					// the roll offers the fullest honest claim; fewer claims is never better (D7.10.1)
					!(a.type === 'ready' && bestReady(legal, a.fewer))
			);
			expect(lost.map(key)).toEqual([]);
		});
});
