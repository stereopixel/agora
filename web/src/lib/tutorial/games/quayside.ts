import type { Action, PrivateView, PublicView } from '#lib/engine/quayside.js';
import type { TutorialDef } from '../types.js';

/** Live UI staging state reported by `QuaysideTable` for dynamic spotlighting. */
export interface QuaysideDraft {
	keptLots: number[];
	offering: boolean;
	offerTo: number | null;
	offerGiveLots: number[];
	offerGiveTrades: number[];
	/** Whose side the offer form lists. */
	offerSide?: 'give' | 'take';
	offerGiveMoney: number;
	offerTakeLots: number[];
	offerTakeTrades: number[];
	tradePick: number | null;
	planned: Array<{ lot: number; trade: number }>;
	counting: boolean;
}

// Trade indices (matching `rules.rs`):
const CHANDLER = 0; // full size 3
const SAILMAKER = 1; // full size 3
const LANTERNS = 2; // full size 3
const BAKERY = 4; // full size 4

// Year 1 deeds kept by you (0-based lot indices; displayed as Lot 16, 17, 22, 23, 24):
const Y1_KEEP_LOTS = [15, 16, 21, 22, 23] as const;
// Year 2 deeds kept by you (displayed as Lot 19, 20, 21, 26):
const Y2_KEEP_LOTS = [18, 19, 20, 25] as const;

// Year 1 target shops: 3/3 Chandler on Lots 16-18, 3/4 Bakery on Lots 22-24.
const Y1_SHOPS: ReadonlyArray<{ lot: number; trade: number }> = [
	{ lot: 15, trade: CHANDLER },
	{ lot: 16, trade: CHANDLER },
	{ lot: 17, trade: CHANDLER },
	{ lot: 21, trade: BAKERY },
	{ lot: 22, trade: BAKERY },
	{ lot: 23, trade: BAKERY }
];

// Year 2 target shops: 3/3 Sailmaker on Lots 19-21.
const Y2_SHOPS: ReadonlyArray<{ lot: number; trade: number }> = [
	{ lot: 18, trade: SAILMAKER },
	{ lot: 19, trade: SAILMAKER },
	{ lot: 20, trade: SAILMAKER }
];

/** Predetermined 33-tile prefix of `TilePile` (90 tiles total, CardIds 85..174). */
const TILE_SHUFFLE: number[] = [
	// Year 1 — You (slots 85..91): 3 Chandler, 2 Bakery, 1 Sailmaker, 1 Lanterns
	85, 86, 87, 110, 111, 91, 97,
	// Year 1 — Ada (slots 92..98): 2 Sailmaker, 2 Fishmonger, 1 Cooper, 1 Ropewalk, 1 Smokehouse
	92, 93, 103, 104, 117, 124, 132,
	// Year 1 — Ben (slots 99..105): 2 Lanterns, 2 Bakery, 1 Cooper, 1 Tavern, 1 Shipyard
	98, 99, 112, 113, 118, 140, 148,
	// Year 2 — You (slots 106..109): 3 Sailmaker, 1 Cooper
	94, 95, 96, 119,
	// Year 2 — Ada (slots 110..113): 2 Fishmonger, 1 Cooper, 1 Ropewalk
	105, 106, 120, 125,
	// Year 2 — Ben (slots 114..117): 2 Cooper, 1 Tavern, 1 Shipyard
	121, 122, 141, 149
];

/** Year 1 `DeedPile` prefix (21 deeds dealt: 7 each to You, Ada, Ben). */
const Y1_DEED_SHUFFLE: number[] = [
	// You (slots 0..6): Lots 16, 17, 22, 23, 24 (Old Market) + isolated Lots 1, 71
	15, 16, 21, 22, 23, 0, 70,
	// Ada (slots 7..13): Lot 18 (Old Market) + Lots 6-9 (Chapel Hill) + discards 56, 57
	17, 5, 6, 7, 8, 55, 56,
	// Ben (slots 14..20): Lot 25 (Old Market) + Lots 28-31 (Lantern Row) + discards 61, 62
	24, 27, 28, 29, 30, 60, 61
];

/** Year 2 `DeedPile` prefix (18 deeds dealt: 6 each to You, Ada, Ben). */
const Y2_DEED_SHUFFLE: number[] = [
	// You (slots 21..26): Lots 19, 20, 21, 26 (Old Market) + isolated Lots 2, 72
	18, 19, 20, 25, 1, 71,
	// Ada (slots 27..32): Lots 10-13 (Chapel Hill) + discards 41, 42
	9, 10, 11, 12, 40, 41,
	// Ben (slots 33..38): Lots 32-35 (Lantern Row) + discards 43, 44
	31, 32, 33, 34, 42, 43
];

function sameLotSet(actual: number[], expected: readonly number[]): boolean {
	if (actual.length !== expected.length) return false;
	const a = [...actual].sort((x, y) => x - y);
	const b = [...expected].sort((x, y) => x - y);
	return a.every((v, i) => v === b[i]);
}

function nextDeedTarget(draft: QuaysideDraft | null, targetLots: readonly number[]): string {
	const kept = new Set(draft?.keptLots ?? []);
	for (const lot of targetLots) {
		if (!kept.has(lot)) return `deed:${lot}`;
	}
	return 'prompt-confirm';
}

function nextBuildTarget(
	draft: QuaysideDraft | null,
	shops: ReadonlyArray<{ lot: number; trade: number }>
): string {
	const planned = new Map((draft?.planned ?? []).map((p) => [p.lot, p.trade]));
	for (const s of shops) {
		if (planned.get(s.lot) === s.trade) continue;
		if (draft?.tradePick !== s.trade) return `tile:${s.trade}`;
		return `lot:${s.lot}`;
	}
	return 'prompt-confirm';
}

function matchesPlannedBuild(
	action: Action,
	expected: ReadonlyArray<{ lot: number; trade: number }>,
	tileTradeByCard: Map<number, number>
): boolean {
	if (action.type !== 'build' || action.shops.length !== expected.length) return false;
	for (const exp of expected) {
		const found = action.shops.find((s) => s.lot === exp.lot);
		if (!found) return false;
		if (tileTradeByCard.get(found.tile) !== exp.trade) return false;
	}
	return true;
}

// CardRef -> trade lookup for our deterministic Year 1 & Year 2 hands:
const TILE_TRADE = new Map<number, number>(
	TILE_SHUFFLE.map((cardId, i) => {
		const slot = 85 + i;
		const t = cardId - 85;
		// Matches `rules::kind`: full sizes [3,3,3,4,4,4,5,5,5,6,6,6], counts = full + 3.
		const counts = [6, 6, 6, 7, 7, 7, 8, 8, 8, 9, 9, 9];
		let rem = t;
		let trade = 11;
		for (let k = 0; k < counts.length; k++) {
			if (rem < counts[k]) {
				trade = k;
				break;
			}
			rem -= counts[k];
		}
		return [slot, trade];
	})
);

export const quaysideTutorial: TutorialDef<PublicView, PrivateView, Action, QuaysideDraft> = {
	id: 'quayside-basics',
	game: 'quayside',
	title: 'Quayside Basics',
	summary:
		'Claim adjacent lots, strike deals for tiles and built shops, and grow complete businesses in a 2-year harbour match.',
	duration: '5 min',
	seats: 3,
	humanSeat: 0,
	botNames: ['Ada', 'Ben'],
	goalsDock: 'mid-right',
	config: { years: 2 },
	script: {
		shuffles: [TILE_SHUFFLE, Y1_DEED_SHUFFLE, Y2_DEED_SHUFFLE],
		randoms: []
	},
	botMoves: [
		// Year 1 Keeping (sealed): Ada & Ben submit after you (ply 0)
		{ ply: 1, seat: 1, action: { type: 'keep', deeds: [7, 8, 9, 10, 11] } },
		{ ply: 2, seat: 2, action: { type: 'keep', deeds: [14, 15, 16, 17, 18] } },
		// Year 1 Trading: Ada offers Lot 18 for your Sailmaker tile (slot 90) + 10,000 marks
		{
			ply: 3,
			seat: 1,
			action: {
				type: 'offer',
				to: 0,
				give: { lots: [17], tiles: [], money: 0, trades: [] },
				take: { lots: [], tiles: [90], money: 10_000, trades: [] }
			}
		},
		// You accept Ada's offer (ply 4), then offer Ben your Lanterns (91) for his Bakery (101) (ply 5)
		{ ply: 6, seat: 2, action: { type: 'accept', id: 1, tiles: [] } },
		// You say Done (ply 7); Ada & Ben finish trading
		{ ply: 8, seat: 1, action: { type: 'done' } },
		{ ply: 9, seat: 2, action: { type: 'done' } },
		// Year 1 Building (sealed): Ada builds 3/3 Sailmaker (Lots 6-8), Ben builds 3/3 Lanterns (Lots 28-30) + 1 Bakery on Lot 25
		{
			ply: 11,
			seat: 1,
			action: {
				type: 'build',
				shops: [
					{ lot: 5, tile: 90 },
					{ lot: 6, tile: 92 },
					{ lot: 7, tile: 93 }
				]
			}
		},
		{
			ply: 12,
			seat: 2,
			action: {
				type: 'build',
				shops: [
					{ lot: 27, tile: 91 },
					{ lot: 28, tile: 99 },
					{ lot: 29, tile: 100 },
					{ lot: 24, tile: 102 }
				]
			}
		},
		// Year 2 Keeping (sealed): Ada & Ben submit after you (ply 13)
		{ ply: 14, seat: 1, action: { type: 'keep', deeds: [27, 28, 29, 30] } },
		{ ply: 15, seat: 2, action: { type: 'keep', deeds: [33, 34, 35, 36] } },
		// Year 2 Trading: You offer Ben 20,000 marks for his built Bakery on Lot 25 (ply 16); Ben accepts
		{ ply: 17, seat: 2, action: { type: 'accept', id: 2, tiles: [] } },
		// You say Done (ply 18); Ada & Ben finish trading
		{ ply: 19, seat: 1, action: { type: 'done' } },
		{ ply: 20, seat: 2, action: { type: 'done' } },
		// Year 2 Building (sealed): Ada builds 3/4 Fishmonger (Lots 10-12), Ben builds 2/4 Cooper (Lots 31-32)
		{
			ply: 22,
			seat: 1,
			action: {
				type: 'build',
				shops: [
					{ lot: 9, tile: 94 },
					{ lot: 10, tile: 95 },
					{ lot: 11, tile: 110 }
				]
			}
		},
		{
			ply: 23,
			seat: 2,
			action: {
				type: 'build',
				shops: [
					{ lot: 30, tile: 103 },
					{ lot: 31, tile: 114 }
				]
			}
		}
	],
	steps: [
		{
			id: 'welcome',
			kind: 'explain',
			title: 'Welcome to Quayside',
			body: 'Claim harbour lots, trade anything with rivals, and open connected shops of the same trade. This quick 2-year match teaches the whole game — whoever ends with the most money wins.',
			nextLabel: 'Let’s play'
		},
		{
			id: 'hud-me',
			kind: 'explain',
			title: 'Your purse & holdings',
			body: 'Everyone starts with 50,000 marks. Your card shows your money, your yearly income and your lots; your colour this game is on it too. Your hand sits below: the deeds you choose now, your shop tiles later.',
			target: 'me-panel'
		},
		{
			id: 'hud-year',
			kind: 'explain',
			title: 'The year tracker',
			body: 'Each year runs in four beats: keep Deeds, draw Shop Tiles, Trade openly, then Build shops and collect Income. A full game lasts 6 years — this lesson runs 2.',
			target: 'year-pill'
		},
		{
			id: 'hud-rivals',
			kind: 'explain',
			title: 'Your rivals',
			body: 'Ada and Ben’s cards run along the top. You always see their lots, yearly income and face-up shop tiles — handy for spotting deals that help both sides.',
			target: 'opp-panel'
		},
		{
			id: 'y1-keep',
			kind: 'action',
			title: 'Keep 5 neighbouring deeds',
			body: 'Shops only form a business when they share a side inside the same quarter (never diagonally or across streets). Tap Deeds 16, 17, 22, 23, and 24 in Old Market, then press Keep 5/5.',
			badge: 'Sealed choice',
			target: ({ draft }) => nextDeedTarget(draft, Y1_KEEP_LOTS),
			guard: {
				allowAction: (a) => a.type === 'keep' && sameLotSet(a.deeds, [0, 1, 2, 3, 4]),
				nudge: 'Pick Deeds 16, 17, 22, 23, and 24 (all in Old Market), then click Keep 5/5.'
			},
			completeWhen: ({ ply }) => ply >= 1
		},
		{
			id: 'y1-keep-open',
			kind: 'observe',
			title: 'Opening everyone’s deeds',
			body: 'Deed picks are sealed until everyone chooses. Watch each player’s lots appear on the map, one player at a time, then the shop tiles being dealt.',
			completeWhen: ({ pub }) => pub.phase === 'trading'
		},
		{
			id: 'y1-tiles',
			kind: 'explain',
			title: 'Face-up shop tiles',
			body: 'Every trade has a full business size (3 to 6). You drew 3 Chandlers (full at 3) and 2 Bakeries (full at 4), plus a Sailmaker and a Lanterns tile you can trade away.',
			badge: 'Complete = bonus!',
			target: 'my-tiles'
		},
		{
			id: 'y1-accept-ada',
			kind: 'action',
			title: 'Accept Ada’s deal',
			body: 'Ada wants your Sailmaker tile and 10,000 marks for Lot 18, right next to your Lots 16 & 17 (it’s lit on the map). That lets you finish a 3-shop Chandler this year. Click Accept.',
			badge: 'Open trading',
			target: ({ pub }) => (pub.offers.length > 0 ? 'offer-accept' : null),
			guard: {
				allowAction: (a) => a.type === 'accept' && a.id === 0,
				nudge: 'Click Accept on Ada’s offer, in the offers panel.'
			},
			completeWhen: ({ ply }) => ply >= 5
		},
		{
			id: 'y1-offer-ben',
			kind: 'action',
			title: 'Make your own offer to Ben',
			body: 'Ben holds a Bakery tile you need for Lots 22–24, and he collects Lanterns. Click Offer by Ben, tap your Lanterns tile, then Ben’s side and his Bakery tile, then Send.',
			badge: 'Direct offer',
			target: ({ draft }) => {
				if (!draft?.offering || draft.offerTo !== 2) return 'offer-to:2';
				if (!draft.offerGiveTrades.includes(LANTERNS))
					return draft.offerSide === 'take' ? 'offer-side:give' : `offer-give-tile:${LANTERNS}`;
				if (!draft.offerTakeTrades.includes(BAKERY))
					return draft.offerSide === 'take' ? `offer-take-tile:${BAKERY}` : 'offer-side:take';
				return 'offer-send';
			},
			guard: {
				allowAction: (a) =>
					a.type === 'offer' &&
					a.to === 2 &&
					a.give.lots.length === 0 &&
					a.give.money === 0 &&
					a.give.tiles.length === 1 &&
					TILE_TRADE.get(a.give.tiles[0]) === LANTERNS &&
					a.take.lots.length === 0 &&
					a.take.money === 0 &&
					a.take.tiles.length === 1 &&
					TILE_TRADE.get(a.take.tiles[0]) === BAKERY,
				nudge: 'Offer Ben your Lanterns tile in exchange for his Bakery tile.'
			},
			completeWhen: ({ ply }) => ply >= 6
		},
		{
			id: 'y1-ben-accepts',
			kind: 'observe',
			title: 'Deal struck!',
			body: 'Ben accepts the 1-for-1 tile swap. Both of you now hold matching sets ready to build.',
			completeWhen: ({ ply }) => ply >= 7
		},
		{
			id: 'y1-trade-done',
			kind: 'action',
			title: 'Finish trading',
			body: 'Trading ends as soon as every player says Done. Click Done in the bar to move to Building.',
			target: 'trading-done',
			guard: {
				allowAction: (a) => a.type === 'done',
				nudge: 'Click Done to end Year 1 trading.'
			},
			completeWhen: ({ ply }) => ply >= 8
		},
		{
			id: 'y1-trade-close',
			kind: 'observe',
			title: 'Moving to Building',
			body: 'Ada and Ben also wrap up trading. Time to open your shops!',
			completeWhen: ({ pub }) => pub.phase === 'building'
		},
		{
			id: 'y1-build',
			kind: 'action',
			title: 'Build two businesses',
			body: 'Pick a tile, then tap your empty lots to place it (the tile stays selected while you have spares). Place 3 Chandlers on Lots 16–18 and 3 Bakeries on Lots 22–24, then click Done.',
			badge: '3/3 = 50k · 3/4 = 40k',
			target: ({ draft }) => nextBuildTarget(draft, Y1_SHOPS),
			guard: {
				allowAction: (a) => matchesPlannedBuild(a, Y1_SHOPS, TILE_TRADE),
				nudge:
					'Place 3 Chandlers on Lots 16, 17, 18 and 3 Bakeries on Lots 22, 23, 24, then click Done.'
			},
			completeWhen: ({ ply }) => ply >= 11
		},
		{
			id: 'y1-build-open',
			kind: 'observe',
			title: 'Shops open & Year 1 pays out',
			body: 'Everyone’s shops open, one player at a time, then each business pays its income. Watch the town; Skip in the bar jumps to the end.',
			completeWhen: ({ pub }) => pub.year === 1 && pub.phase === 'keeping'
		},
		{
			id: 'y1-income',
			kind: 'explain',
			title: 'Big Year 1 payout!',
			body: 'Your complete 3/3 Chandler paid 50,000 and your 3/4 Bakery paid 40,000 — lifting your purse to 130,000! Notice Ben built a Bakery on Lot 25 right next to yours, but rival shops never merge.',
			badge: '+90,000 marks',
			target: 'me-panel'
		},
		{
			id: 'y2-keep',
			kind: 'action',
			title: 'Final Year: keep 4 deeds',
			body: 'Your goal tracker is now live! Tap Deeds 19, 20, 21, and 26 to claim the middle row of Old Market, then press Keep 4/4.',
			showGoals: true,
			target: ({ draft }) => nextDeedTarget(draft, Y2_KEEP_LOTS),
			guard: {
				allowAction: (a) => a.type === 'keep' && sameLotSet(a.deeds, [21, 22, 23, 24]),
				nudge: 'Pick Deeds 19, 20, 21, and 26 in Old Market, then click Keep 4/4.'
			},
			completeWhen: ({ ply }) => ply >= 14
		},
		{
			id: 'y2-keep-open',
			kind: 'observe',
			title: 'Final Year tiles dealt',
			body: 'Deeds open and everyone draws 4 final shop tiles. You drew 3 Sailmakers — enough for another complete 3/3 business!',
			completeWhen: ({ pub }) => pub.year === 1 && pub.phase === 'trading'
		},
		{
			id: 'y2-buy-built',
			kind: 'action',
			title: 'Buy Ben’s built Bakery!',
			body: 'Built shops stay on their lot when traded! Lot 25 turns your 3/4 Bakery (40k) into a complete 4/4 (80k). Offer Ben 20,000 marks for Lot 25.',
			badge: 'Built lots trade too',
			showGoals: true,
			target: ({ draft }) => {
				if (!draft?.offering || draft.offerTo !== 2) return 'offer-to:2';
				if (draft.offerGiveMoney < 20_000) return 'offer-give-plus';
				if (!draft.offerTakeLots.includes(24))
					return draft.offerSide === 'take' ? 'offer-take-lot:24' : 'offer-side:take';
				return 'offer-send';
			},
			guard: {
				allowAction: (a) =>
					a.type === 'offer' &&
					a.to === 2 &&
					a.give.money === 20_000 &&
					a.give.lots.length === 0 &&
					a.give.tiles.length === 0 &&
					a.take.lots.length === 1 &&
					a.take.lots[0] === 24 &&
					a.take.money === 0 &&
					a.take.tiles.length === 0,
				nudge: 'Offer Ben 20,000 marks (tap + four times) for Lot 25, then click Send.'
			},
			completeWhen: ({ ply }) => ply >= 17
		},
		{
			id: 'y2-ben-sells',
			kind: 'observe',
			title: '4/4 Bakery complete!',
			body: 'Ben takes the 20,000 marks and Lot 25 joins your Bakery — doubling its payout from 40,000 to 80,000!',
			completeWhen: ({ ply }) => ply >= 18
		},
		{
			id: 'y2-trade-done',
			kind: 'action',
			title: 'Wrap up trading',
			body: 'Click Done to enter the final Building phase.',
			target: 'trading-done',
			guard: {
				allowAction: (a) => a.type === 'done',
				nudge: 'Click Done to move to Building.'
			},
			completeWhen: ({ ply }) => ply >= 19
		},
		{
			id: 'y2-trade-close',
			kind: 'observe',
			title: 'Final Building phase',
			body: 'Ada and Ben finish trading. One last build seals the match!',
			completeWhen: ({ pub }) => pub.year === 1 && pub.phase === 'building'
		},
		{
			id: 'y2-build',
			kind: 'action',
			title: 'Complete a 3/3 Sailmaker',
			body: 'Place your 3 Sailmaker tiles on Lots 19, 20, and 21 for another 50,000 marks, then click Done.',
			badge: 'Complete 3/3 = +50k',
			target: ({ draft }) => nextBuildTarget(draft, Y2_SHOPS),
			guard: {
				allowAction: (a) => matchesPlannedBuild(a, Y2_SHOPS, TILE_TRADE),
				nudge: 'Place 3 Sailmakers on Lots 19, 20, and 21, then click Done.'
			},
			completeWhen: ({ ply }) => ply >= 22
		},
		{
			id: 'y2-finish',
			kind: 'observe',
			title: 'Final Year income!',
			body: 'Three complete businesses in Old Market — Chandler (50k), Sailmaker (50k), and Bakery (80k) — pay out 180,000 marks!',
			completeWhen: ({ pub }) => pub.phase === 'finished'
		},
		{
			id: 'victory',
			kind: 'explain',
			title: 'You won Quayside!',
			body: 'You finished with 290,000 marks (Ada 200,000, Ben 200,000). Most money wins; ties go to most shops on the board. You’re ready for a full 6-year harbour match!',
			badge: '290k – 200k – 200k',
			target: 'my-businesses',
			nextLabel: 'Finish'
		}
	],
	goals: [
		{
			id: 'complete-bakery',
			label: 'Buy Lot 25 to complete your 4/4 Bakery (80k/yr)',
			progress: (pub, me) => {
				const bakery = pub.businesses.find(
					(b) => b.owner === me && b.trade === BAKERY && b.lots.length >= 4
				);
				return { done: !!bakery, detail: bakery ? '4/4' : '3/4' };
			}
		},
		{
			id: 'complete-sailmaker',
			label: 'Build a complete 3/3 Sailmaker (50k/yr)',
			progress: (pub, me) => {
				const sail = pub.businesses.find(
					(b) => b.owner === me && b.trade === SAILMAKER && b.lots.length >= 3
				);
				return { done: !!sail, detail: sail ? '3/3' : '0/3' };
			}
		},
		{
			id: 'win-match',
			label: 'Finish Year 2 with the most money',
			progress: (pub, me) => {
				const done = pub.phase === 'finished' && (pub.outcome?.[0]?.seat ?? -1) === me;
				const mine = Math.round((pub.money[me] ?? 0) / 1000);
				return { done, detail: `${mine}k` };
			}
		}
	],
	learned: [
		'Keep neighbouring deeds inside the same quarter — diagonals and streets never connect.',
		'Everything can be traded: lots, shop tiles, money, and even already-built shops (which stay on their lot).',
		'Bigger connected businesses of the same trade pay far more — completing a trade’s full size earns a big bonus.',
		'Every business pays out at the end of every year; the merchant with the most money after the final year wins.'
	]
};
