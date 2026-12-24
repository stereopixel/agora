/**
 * What you are in the middle of at a Hedgerow table: the bird picked and how it is paid for, the
 * eggs laid out so far, the birds to drop, the die that is two foods. The engine's `legal` says what
 * is allowed; this only gathers a move and sends it.
 */
import type {
	Action,
	Face,
	Food,
	Habitat,
	PrivateView,
	PublicView,
	Purse,
	Spot,
	Where
} from '#lib/engine/hedgerow.js';
import { FOODS, HABITATS } from '#lib/engine/hedgerow.js';
import { bird, foodsOf, oneMore, RULES, rowOf, spotKey, total } from './data.js';
import { marksFor } from './marks.js';
import { eggsToPay, waysToPay } from './pay.js';

export interface MovesOptions {
	pub: () => PublicView | null;
	priv: () => PrivateView | null;
	legal: () => Action[];
	me: () => number;
	play: (a: Action) => void;
}

const same = (a: Spot, b: Spot) => spotKey(a) === spotKey(b);

export class Moves {
	readonly #o: MovesOptions;
	/** The bird of the hand to play, and the habitat for it. */
	card = $state<number | null>(null);
	habitat = $state<Habitat | null>(null);
	/** Which of `ways` pays, and the eggs that do. */
	way = $state(0);
	eggs = $state.raw<Spot[]>([]);
	/** Eggs being laid, one entry each, and the food for one more. */
	laid = $state.raw<Spot[]>([]);
	extra = $state<Food | null>(null);
	/** Birds to drop. */
	dropped = $state.raw<number[]>([]);
	/** You pressed Play a bird: your hand is asked for one. */
	choosing = $state(false);
	/** The habitat pointed at in the bar: its row lights. */
	pointed = $state<Habitat | null>(null);
	/** A die of two foods was tapped: which? */
	either = $state(false);
	/** Setting up: birds, study and foods kept. */
	kept = $state.raw<number[]>([]);
	study = $state<number | null>(null);
	foods = $state.raw<Food[]>([]);

	constructor(o: MovesOptions) {
		this.#o = o;
	}

	readonly legal = $derived.by(() => this.#o.legal());
	readonly mine = $derived.by(() => this.legal.length > 0);
	readonly hand = $derived.by(() => this.#o.priv()?.hand ?? []);
	readonly you = $derived.by(() => this.#o.pub()?.players[this.#o.me()] ?? null);
	readonly step = $derived.by(() => (this.mine ? (this.#o.pub()?.ask?.step ?? null) : null));
	readonly keeping = $derived.by(() => this.legal.some((a) => a.type === 'keep'));
	readonly turn = $derived.by(() => this.legal.some((a) => a.type === 'use'));
	readonly canSkip = $derived.by(() => this.can('skip'));
	readonly canReroll = $derived.by(() => this.can('reroll'));

	// ---- eggs being laid
	/** Birds the eggs may go to, with the room each has left. */
	readonly room = $derived.by((): Map<string, { spot: Spot; n: number }> => {
		const step = this.step;
		const out = new Map<string, { spot: Spot; n: number }>();
		if (step?.type !== 'lay' || !this.you) return out;
		this.you.rows.forEach((row, h) =>
			row.forEach((p, col) => {
				const spot = { habitat: HABITATS[h], col };
				const b = bird(p.bird);
				if (!fits(step.on, step.by, spot, p.bird)) return;
				const n = Math.min(b.room - p.eggs, step.single ? 1 : 9);
				if (n > 0) out.set(spotKey(spot), { spot, n });
			})
		);
		return out;
	});
	/** How many must be laid: all there are, or all that fit. */
	readonly toLay = $derived.by(() => {
		const step = this.step;
		if (step?.type !== 'lay') return 0;
		const fit = [...this.room.values()].reduce((n, r) => n + r.n, 0);
		return Math.min(step.left + (this.extra ? 1 : 0), fit);
	});
	/** One more egg can be bought here: with these foods. */
	readonly extraFoods = $derived.by((): Food[] => {
		const step = this.step;
		if (step?.type !== 'lay' || !step.base || !this.you) return [];
		if (!oneMore(this.you.rows[rowOf('meadow')].length)) return [];
		const fit = [...this.room.values()].reduce((n, r) => n + r.n, 0);
		return fit > step.left ? FOODS.filter((_, i) => this.you!.food[i] > 0) : [];
	});
	readonly open = $derived.by(
		() =>
			new Set(
				this.laid.length < this.toLay
					? [...this.room]
							.filter(([k, r]) => this.laid.filter((s) => spotKey(s) === k).length < r.n)
							.map(([k]) => k)
					: []
			)
	);

	readonly marks = $derived.by(() => {
		const marks = marksFor(this.legal, this.step, this.card, this.open);
		return this.choosing ? { ...marks, use: new Set<Habitat>() } : marks;
	});

	// ---- playing a bird
	readonly picked = $derived.by(() => this.hand.find((c) => c.card === this.card)?.bird ?? null);
	readonly ways = $derived.by((): Purse[] =>
		this.picked === null || !this.you ? [] : waysToPay(bird(this.picked), this.you.food)
	);
	readonly paying = $derived.by((): Purse | null => this.ways[this.way] ?? this.ways[0] ?? null);
	/** Eggs the space asks for. */
	readonly eggCost = $derived.by(() =>
		this.habitat && this.you ? RULES.eggCost[this.you.rows[rowOf(this.habitat)].length] : 0
	);

	can = (type: Action['type']) => this.legal.some((a) => a.type === type);
	send = (a: Action) => {
		this.#o.play(a);
		this.reset();
	};
	/** `yes`, `skip` and `reroll` need nothing else. */
	say = (type: 'yes' | 'skip' | 'reroll') => this.send({ type });

	/** Play a bird: the one that can be, else say which. */
	choose = () => {
		const [one, ...more] = this.marks.hand;
		if (one === undefined) return;
		if (more.length) this.choosing = true;
		else this.tapHand(one);
	};
	tapHand = (card: number) => {
		if (!this.marks.hand.has(card)) return;
		if (this.can('give')) return this.send({ type: 'give', paid: { type: 'card', of: card } });
		if (this.can('drop')) {
			const n = this.step?.type === 'drop' ? this.step.count : 0;
			const has = this.dropped.includes(card);
			this.dropped = has
				? this.dropped.filter((c) => c !== card)
				: [...this.dropped, card].slice(-n);
			return;
		}
		const again = this.card === card;
		this.reset();
		this.card = again ? null : card;
	};
	tapSpace = (habitat: Habitat) => {
		if (!this.marks.spaces.has(habitat)) return;
		if (this.can('move')) return this.send({ type: 'move', habitat });
		this.habitat = habitat;
		this.eggs = (this.you && eggsToPay(this.you.rows, this.eggCost)) ?? [];
		// nothing to choose: it goes down
		if (this.ways.length === 1 && !this.eggs.length) this.playIt();
	};
	playIt = () => {
		const { card, picked, habitat, paying } = this;
		if (card === null || picked === null || !habitat || !paying) return;
		this.send({ type: 'play', card, bird: picked, habitat, food: paying, eggs: this.eggs });
	};
	/** Another bird's egg pays instead of the first one picked. */
	swapEgg = (spot: Spot) => {
		const has = this.you?.rows[rowOf(spot.habitat)][spot.col].eggs ?? 0;
		if (this.eggs.filter((s) => same(s, spot)).length < has)
			this.eggs = [...this.eggs.slice(1), spot];
	};
	tapSpot = (spot: Spot) => {
		if (this.habitat) return this.swapEgg(spot);
		if (!this.marks.spots.has(spotKey(spot))) return;
		if (this.can('copy')) return this.send({ type: 'copy', spot });
		if (this.can('give')) return this.send({ type: 'give', paid: { type: 'egg', of: spot } });
		this.laid = [...this.laid, spot];
	};
	unlay = () => (this.laid = this.laid.slice(0, -1));
	layAll = () => this.send({ type: 'lay', spots: this.laid, pay: this.extra });
	setExtra = (food: Food | null) => {
		this.extra = this.extra === food ? null : food;
		this.laid = this.laid.slice(0, this.toLay);
	};

	tapDie = (face: Face) => {
		if (!this.marks.dice) return;
		if (foodsOf(face).length > 1) this.either = !this.either;
		else this.take(face, foodsOf(face)[0]);
	};
	take = (face: Face, food: Food) => this.send({ type: 'take', face, food });
	tapFood = (food: Food) => {
		if (this.keeping) return this.keepFood(food);
		if (!this.marks.foods.has(food)) return;
		if (this.can('pick')) return this.send({ type: 'pick', food });
		this.send({ type: 'give', paid: { type: 'food', of: food } });
	};

	// ---- setting up
	keepBird = (card: number) => {
		this.kept = this.kept.includes(card)
			? this.kept.filter((c) => c !== card)
			: [...this.kept, card];
		this.foods = this.foods.slice(0, 5 - this.kept.length);
	};
	keepFood = (food: Food) => {
		const room = 5 - this.kept.length;
		this.foods = this.foods.includes(food)
			? this.foods.filter((f) => f !== food)
			: [...this.foods, food].slice(-room || 5);
		if (!room) this.foods = [];
	};
	readonly keptFood = $derived.by(
		() => FOODS.map((f) => (this.foods.includes(f) ? 1 : 0)) as Purse
	);
	pickStudy = (card: number) => (this.study = this.study === card ? null : card);
	readonly keepReady = $derived.by(
		() => this.study !== null && this.kept.length + this.foods.length === 5
	);
	keep = () => {
		if (this.study === null) return;
		this.send({ type: 'keep', birds: this.kept, study: this.study, food: this.keptFood });
	};

	reset() {
		this.card = this.habitat = this.extra = null;
		this.way = 0;
		this.eggs = [];
		this.laid = [];
		this.dropped = [];
		this.either = this.choosing = false;
		this.pointed = null;
	}
}

function fits(on: Where, by: Spot | null, spot: Spot, id: number): boolean {
	const here = !!by && same(by, spot);
	if (on.type === 'any') return true;
	if (on.type === 'here') return here;
	const nest = bird(id).nest;
	return (nest === on.nest || nest === 'odd') && (on.type === 'nest' || !here);
}
/** The foods of a purse, one entry each. */
export const each = (purse: Purse): Food[] =>
	FOODS.flatMap((f, i) => Array.from({ length: purse[i] }, () => f));
export const amount = (purse: Purse | null) => (purse ? total(purse) : 0);
