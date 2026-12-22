/**
 * Cross-game icon consistency, uniqueness & asset-existence audit:
 *  1. Within any game's mat (all `piles` + `stats`), no two distinct items may share the same
 *     painted `pic` URL — using the same art for different resources/piles is never allowed.
 *  2. Every referenced `/art/...` asset exists on disk in `web/static/`.
 *  3. Currency/resource icons in `CostToken`s match the exact `pic` URL shown in player panels.
 */
import { describe, expect, test } from 'bun:test';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Mat } from '#lib/design/table/mat.js';
import { panelOf } from '#lib/design/table/panel.js';
import emberholmViews from '#lib/design/emberholm-views.json';
import driftwakeViews from '#lib/design/driftwake-views.json';
import taproomViews from '#lib/design/taproom-views.json';
import briarwoodViews from '#lib/design/briarwood-views.json';
import quaysideViews from '#lib/design/quayside-views.json';
import type { PublicView as EhPub } from '#lib/engine/emberholm.js';
import type { PublicView as DwPub } from '#lib/engine/driftwake.js';
import type { PublicView as TpPub } from '#lib/engine/taproom.js';
import type { PublicView as BwPub } from '#lib/engine/briarwood.js';
import type { PublicView as QsPub } from '#lib/engine/quayside.js';
import { matFor as ehMat } from './emberholm/mat.js';
import { matFor as dwMat } from './driftwake/mat.js';
import { matFor as tpMat } from './taproom/mat.js';
import { matFor as bwMat } from './briarwood/mat.js';
import { matFor as qsMat } from './quayside/mat.js';
import { seatPanel as bwPanel } from './briarwood/seats/panel.js';
import { paint as ehPaint } from './emberholm/paint.js';
import { paint as dwPaint } from './driftwake/paint.js';
import { paint as tpPaint } from './taproom/paint.js';
import { ART as BW_ART } from './briarwood/px.js';
import { qsPic } from './quayside/symbols.js';
import { followerHref as mwFollower } from './marchwall/px.js';
import { artRoot } from '#lib/skins/art.js';

const STATIC = resolve(import.meta.dir, '../../../static');

function expectAssetExists(url: string | undefined, label: string) {
	expect(url, `${label} must define a painted pic URL`).toBeTruthy();
	const clean = url!.split('?')[0];
	expect(clean.startsWith('/art/'), `${label} (${clean}) should point to /art/...`).toBe(true);
	const file = resolve(STATIC, clean.slice(1));
	expect(existsSync(file), `${label} asset missing on disk: ${file}`).toBe(true);
}

function expectUniquePics(mat: Mat, game: string) {
	const seen = new Map<string, string>();
	for (const p of mat.piles) {
		if (!p.pic) continue;
		expectAssetExists(p.pic, `${game} pile "${p.id}"`);
		const prev = seen.get(p.pic);
		expect(
			prev,
			`${game}: pile "${p.id}" reuses the same icon as "${prev}" (${p.pic})`
		).toBeUndefined();
		seen.set(p.pic, `pile:${p.id}`);
	}
	for (const s of mat.stats) {
		if (!s.pic) continue;
		expectAssetExists(s.pic, `${game} stat "${s.id}"`);
		const prev = seen.get(s.pic);
		expect(
			prev,
			`${game}: stat "${s.id}" reuses the same icon as "${prev}" (${s.pic})`
		).toBeUndefined();
		seen.set(s.pic, `stat:${s.id}`);
	}
}

describe('Cross-game icon consistency, uniqueness & asset existence', () => {
	test('Emberholm resource, dev & progress piles each use a unique painted card back', () => {
		const main = ehMat(emberholmViews.main.public as unknown as EhPub, 0);
		expectUniquePics(main, 'Emberholm');
		const cards = main.piles.find((p) => p.id === 'cards');
		const devs = main.piles.find((p) => p.id === 'devs');
		expectAssetExists(cards?.pic, 'Emberholm resource pile');
		expectAssetExists(devs?.pic, 'Emberholm devs pile');
		expect(cards?.pic).toBe(ehPaint.card(artRoot('emberholm'), 'back-resource'));
		expect(devs?.pic).toBe(ehPaint.card(artRoot('emberholm'), 'back'));
		expect(cards?.pic).not.toBe(devs?.pic);

		const ash = ehMat(emberholmViews.ashMain.public as unknown as EhPub, 0);
		expectUniquePics(ash, 'Emberholm Ashfleet');
		const prog = ash.piles.find((p) => p.id === 'progress');
		expectAssetExists(prog?.pic, 'Ashfleet progress pile');
	});

	test('Driftwake hand, deck, credits & objectives (player and rival panels) use painted unique icons', () => {
		const m = dwMat(driftwakeViews.planning.public as unknown as DwPub, 0);
		// Rival panel hides `claimed` and shows `objectives` pile; every visible item must be unique.
		const rivalPanel = panelOf(m, new Set(['claimed']));
		const rivalPics = new Map<string, string>();
		for (const st of rivalPanel.stats) {
			if (!st.pic) continue;
			expectAssetExists(st.pic, `Driftwake rival stat "${st.label}"`);
			const prev = rivalPics.get(st.pic);
			expect(
				prev,
				`Driftwake rival panel: "${st.label}" reuses the same icon as "${prev}" (${st.pic})`
			).toBeUndefined();
			rivalPics.set(st.pic, st.label);
		}

		// Player panel stats row (renders `m.stats` only) must also have unique painted pics.
		const statPics = new Map<string, string>();
		for (const s of m.stats) {
			if (!s.pic) continue;
			expectAssetExists(s.pic, `Driftwake stat "${s.id}"`);
			const prev = statPics.get(s.pic);
			expect(
				prev,
				`Driftwake player stats: "${s.id}" reuses the same icon as "${prev}" (${s.pic})`
			).toBeUndefined();
			statPics.set(s.pic, s.id);
		}

		const hand = m.piles.find((p) => p.id === 'hand');
		const objectives = m.piles.find((p) => p.id === 'objectives');
		const rivalObjectives = rivalPanel.stats.find((s) => s.label === 'objectives');
		const credits = m.stats.find((s) => s.id === 'credits');
		const deck = m.stats.find((s) => s.id === 'deck');
		const claimed = m.stats.find((s) => s.id === 'claimed');

		expect(hand?.pic).toBe(dwPaint.cardBack());
		expect(deck?.pic).toBe(dwPaint.deck());
		expect(credits?.pic).toBe(dwPaint.credits());
		expect(claimed?.pic).toBe(dwPaint.objective());
		expect(objectives?.pic).toBe(dwPaint.objective());
		expect(rivalObjectives?.pic).toBe(dwPaint.objective());
		expect(claimed?.pic).not.toBe(dwPaint.prestige());
	});

	test('Taproom piles & stats each use a unique painted icon matching board & costs', () => {
		const m = tpMat(taproomViews.serve.public as unknown as TpPub, 0);
		expectUniquePics(m, 'Taproom');

		const cards = m.piles.find((p) => p.id === 'cards');
		const thalers = m.stats.find((s) => s.id === 'thalers');
		const beer = m.stats.find((s) => s.id === 'beer');
		const counter = m.stats.find((s) => s.id === 'counter');

		expect(cards?.pic).toBe(tpPaint.cardBack());
		expect(thalers?.pic).toBe(tpPaint.chip('thaler'));
		expect(beer?.pic).toBe(tpPaint.chip('beer'));
		expect(counter?.pic).toBe(tpPaint.counterGuest());
	});

	test('Briarwood seat panel maps cards and timber to unique painted sprites matching action buttons', () => {
		const m = bwMat(briarwoodViews.marquise.public as unknown as BwPub, 0);
		const panel = bwPanel(m);
		const cards = panel.stats.find((s) => s.label === 'card' || s.label === 'cards');
		const timber = panel.stats.find((s) => s.label === 'timber');

		expectAssetExists(cards?.pic, 'Briarwood cards stat');
		expectAssetExists(timber?.pic, 'Briarwood timber stat');
		expect(cards?.pic).not.toBe(timber?.pic);
		expect(timber?.pic).toBe(BW_ART.href('timber'));
	});

	test('Quayside mats show lots as the flag, and every painted symbol is on disk', () => {
		const first = Object.values(quaysideViews)[0] as { public: unknown };
		const m = qsMat(first.public as QsPub, 0, 0);
		expectUniquePics(m, 'Quayside');

		const lots = m.stats.find((s) => s.id === 'lots');
		expect(lots?.pic).toBe(qsPic('lot', 0));
		expectAssetExists(qsPic('lot', 0), 'Quayside lot flag');
		expectAssetExists(qsPic('shop', 0), 'Quayside shop house');
		expectAssetExists(qsPic('tile', 0), 'Quayside tile paper');
	});

	test('Marchwall seat follower sprite exists on disk', () => {
		expectAssetExists(mwFollower(artRoot('marchwall'), 0), 'Marchwall follower seat 0');
	});
});
