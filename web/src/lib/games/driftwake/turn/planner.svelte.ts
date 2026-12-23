/**
 * What a Driftwake player has in hand at the table: the thing tapped (its moves are in the bar), a
 * question with several answers on the board, the move waiting for its confirm, and the terms being
 * put together. What is allowed always comes from the engine's legal moves. Make it while the table
 * is set up.
 */
import { untrack } from 'svelte';
import { sfx } from '#lib/audio/browser.svelte.js';
import type { Action, PrivateView, PublicView, Shown } from '#lib/engine/driftwake.js';
import { prefs } from '#lib/prefs.svelte.js';
import { answers, askedChooser } from '../asked.logic.js';
import { describeMove } from '../draft.js';
import { marksFor } from '../marks.js';
import { currentContract, ofType } from '../plan.js';
import { handOn, promptButtons } from '../words.js';
import type { ChooserState, Draft } from '../table.types.js';
import { barButtons, type BarButton, type BarDoes } from './bar.js';
import { pickedCard, pickedMerc, pickedPart } from './pending.js';
import { standing, stillStands } from './standing.js';
import { answersFor, same, wordsFor, type Subject } from './subject.js';
import { cardChoices, faceOf, mercChoices, partChoices } from './taps.js';
import { TermsForm } from './terms.svelte.js';

export interface Env {
	pub: () => PublicView | null;
	priv: () => PrivateView | null;
	legal: () => Action[];
	me: () => number;
	busy: () => boolean;
	name: (seat: number) => string;
	play: (action: Action) => Promise<unknown>;
}

export class Planner {
	draft = $state.raw<Draft | null>(null);
	/** A question you opened by a tap. */
	#chooser = $state.raw<ChooserState | null>(null);
	#subject = $state.raw<Subject | null>(null);
	readonly terms = new TermsForm();
	readonly #env: Env;

	constructor(env: Env) {
		this.#env = env;
		// Others' moves leave yours in hand while it still stands: talk must not take it from you.
		let last = -1;
		$effect(() => {
			const pub = env.pub();
			const seq = pub?.seq ?? -1;
			const legal = env.legal();
			untrack(() => {
				if (seq === last) return;
				last = seq;
				const s = this.#subject;
				if (s && !(pub && answersFor(pub, legal, s).length)) this.#subject = null;
				const d = this.draft;
				if (d && pub && stillStands(d.standing, pub, legal, d.action)) return;
				this.draft = null;
				this.#chooser = null;
			});
		});
		$effect(() => {
			const pub = env.pub();
			const id = pub && pub.negotiating !== null ? currentContract(pub) : null;
			const me = env.me();
			untrack(() => {
				if (pub && id !== null) this.terms.open(id, pub.missionLeader, me, pub.seats);
			});
		});
	}

	get #pub() {
		return this.#env.pub();
	}
	get legal() {
		return this.#env.legal();
	}
	get myMove() {
		return this.legal.length > 0 && !this.#env.busy();
	}
	#face = (card: number) => faceOf(this.#pub, this.#env.priv(), card);
	#mine = $derived.by(() => this.#env.pub()?.players[this.#env.me()]);

	// ---- questions -------------------------------------------------------------------------------

	readonly #asked = $derived.by(() => {
		const pub = this.#env.pub();
		const priv = this.#env.priv();
		if (!pub || !priv || !this.myMove) return null;
		const prompt = pub.run?.prompts[0] ?? null;
		return askedChooser({
			pub,
			priv,
			mine: this.#mine,
			legal: this.legal,
			prompt,
			myPrompt: prompt?.seat === this.#env.me(),
			faceOf: this.#face
		});
	});
	readonly #question = $derived(answers(this.#asked));
	/** What the table asks of you, while it has answers to pick. */
	get asked() {
		return this.#asked;
	}
	/** The question on the board: one you opened, else the one the table asks. */
	get shown(): ChooserState | null {
		return this.#chooser ?? this.#question.list;
	}

	// ---- the bar ---------------------------------------------------------------------------------

	readonly move = $derived.by(() => {
		const pub = this.#env.pub();
		if (!this.draft || !pub) return null;
		return describeMove(
			{
				pub,
				me: this.#env.me(),
				name: this.#env.name,
				face: this.#face,
				objectives: this.#env.priv()?.objectives ?? [],
				offered: ofType(this.legal, 'keepObjectives').map((a) => a.drop)
			},
			this.draft.action
		);
	});
	get subject() {
		return this.#subject;
	}
	/** What the bar says of the thing you tapped. */
	get about() {
		const pub = this.#pub;
		return pub && this.#subject ? wordsFor(pub, this.#env.me(), this.#subject) : null;
	}
	readonly bar = $derived.by((): BarButton[] => {
		const pub = this.#env.pub();
		if (!pub || !this.legal.length) return [];
		return barButtons({
			confirm: this.move?.confirm ?? null,
			chooser: !!this.#chooser,
			subject: this.#subject ? answersFor(pub, this.legal, this.#subject) : [],
			terms: ofType(this.legal, 'propose').length ? !!this.terms.shares : null,
			legal: this.legal,
			buttons: this.#asked ? this.#question.buttons : promptButtons(this.legal),
			handOn: this.#asked ? null : handOn(this.legal, this.#env.name)
		});
	});
	act(b: BarDoes) {
		switch (b.do) {
			case 'send':
				return void this.send(b.action);
			case 'press':
				return this.press(b.action);
			case 'undo':
				return this.undo();
			case 'confirm':
				return void (this.draft && this.send(this.draft.action));
			case 'propose': {
				const shares = this.terms.shares;
				return void (shares && this.send({ type: 'propose', shares }));
			}
			case 'choose':
				this.clear();
				this.#chooser = b.chooser;
		}
	}
	/** Takes back one thing: the move, else the question, else the pick. */
	undo() {
		if (this.draft) this.draft = null;
		else if (this.#chooser) this.#chooser = null;
		else this.#subject = null;
	}
	clear() {
		this.draft = null;
		this.#chooser = null;
		this.#subject = null;
	}
	async send(a: Action) {
		this.clear();
		sfx().play({ id: 'ui.confirm' });
		await this.#env.play(a);
	}
	/** Takes a move, held for your confirm unless it is one tap (the roll, Done) or you turned that off. */
	press(a: Action) {
		const pub = this.#pub;
		const oneTap = a.type === 'ready' || a.type === 'done' || (a.type === 'pass' && a.to === null);
		if (oneTap || !prefs.confirmMoves || !pub) void this.send(a);
		else this.draft = { action: a, standing: standing(pub, a) };
	}

	// ---- taps ------------------------------------------------------------------------------------

	/** What carries the moving dashes. */
	readonly marks = $derived.by(() => {
		const pub = this.#env.pub();
		return marksFor(
			pub?.players ?? [],
			this.#env.me(),
			pub && !this.#env.busy() ? this.#env.legal() : []
		);
	});
	/** What a tap on the board can pick up. */
	canTap = (s: Subject) => {
		const pub = this.#pub;
		return this.myMove && !!pub && answersFor(pub, this.legal, s).length > 0;
	};
	tap(s: Subject) {
		const pub = this.#pub;
		if (!pub || !this.canTap(s)) return;
		const again = same(this.#subject, s);
		this.clear();
		if (again) return;
		const ways = answersFor(pub, this.legal, s);
		if (!prefs.confirmMoves && ways.length === 1) return void this.send(ways[0].action);
		this.#subject = s;
	}
	isPicked = (s: Subject) => same(this.#subject, s);

	/** The same thing tapped twice sends it; one way is held for your confirm, several are asked. */
	#ways(c: ChooserState, picked: boolean) {
		if (picked && this.draft) return void this.send(this.draft.action);
		this.clear();
		if (c.choices.length === 1) this.press(c.choices[0].action);
		else if (c.choices.length) this.#chooser = c;
	}
	playable = (c: Shown) => this.marks.hand.has(c.card);
	tapCard(c: Shown) {
		this.#ways(cardChoices(this.legal, c.card, c.face, this.#face), this.picked.card === c.card);
	}
	hireable = (card: number) => this.marks.hire.has(card);
	tapMerc(card: number) {
		const pub = this.#pub;
		if (pub) this.#ways(mercChoices(pub, this.legal, card, this.#face), this.picked.merc === card);
	}
	usable = (id: number) => this.marks.parts.has(id);
	tapPart(id: number) {
		this.#ways(partChoices(this.legal, this.#mine?.shipParts ?? [], id), this.picked.part === id);
	}
	get picked() {
		return {
			card: pickedCard(this.draft),
			merc: pickedMerc(this.draft),
			part: pickedPart(this.draft, this.#mine?.shipParts ?? [])
		};
	}
}
