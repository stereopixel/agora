// What `behaviour.ts` records for each game: its design states and the taps tried on each (also
// walked by `stability.ts`), and `press`, which takes one step.
import type { Page } from 'puppeteer-core';

export interface Walks {
	/** The design id's prefix: state `x` is `/design?s=<prefix>-x`. */
	prefix: string;
	/** Named element lists a step can index: `h0` is the first live element of `h`. */
	lists: Record<string, string>;
	/** Every state, with the walks tried on it (it is always recorded untouched too). */
	states: Record<string, string[][]>;
}

export const WALKS: Record<string, Walks> = {
	briarwood: {
		prefix: 'bw',
		lists: {
			g: 'svg [role=button][aria-pressed="false"][aria-label*="lade"]',
			f: 'svg [role=button][aria-pressed="false"][aria-label*="orest"]',
			h: '[aria-label="Your hand"] button',
			i: '[aria-label="Items"] button'
		},
		states: {
			pick: [['c:Eyrie · reach']],
			keep: [
				['h0', 'h1', 'h2'],
				['h0', 'c:Pick']
			],
			marquise: [
				['c:Battle', 'g0'],
				['c:Mill', 'g0', 'g0'],
				['c:March', 'g0', 'g0', 'g0', 'g0', 'c:Fewer', 'c:undo'],
				['c:Recruit'],
				['c:Overwork', 'g0', 'h0'],
				['c:Mill', 'c:Mill'],
				['h0']
			],
			timber: [['c:Glade']],
			edict: [
				['h0', 'c:Move', 'h0', 'c:Battle'],
				['h0', 'c:✕']
			],
			eyrie: [['g0'], ['g0', 'g0'], ['c:Disgrace'], ['c:Move', 'g0', 'g0'], ['c:Battle', 'g0']],
			ambush: [['h0']],
			losses: [['c:Lose']],
			discard: [['h0'], ['h0', 'h1', 'h2']],
			finished: [],
			uprising: [
				['g0', 'h0', 'h1', 'h2'],
				['c:Stir', 'g0']
			],
			alliance: [
				['c:Rally', 'h0'],
				['c:Drill', 'h0'],
				['c:Night move', 'g0', 'g0'],
				['c:Organise', 'g0']
			],
			raids: [
				['c:Night move', 'g0', 'g0'],
				['c:Recruit', 'g0'],
				['c:Night battle', 'g0']
			],
			outcry: [['h0']],
			purge: [],
			character: [['c:Warden'], ['c:Mender']],
			forest: [['f0'], ['g0']],
			vagabond: [
				['c:Move', 'g0'],
				['c:Aid', 'h0'],
				['c:Battle', 'g0'],
				['c:Repair', 'i0'],
				['c:Quest'],
				['c:Strike'],
				['c:Explore'],
				['c:Coalition', 'h0'],
				['c:Take dominance', 'h0', 'h0']
			],
			refresh: [
				['i0', 'i1', 'i2'],
				['i0', 'c:Pick']
			],
			damage: [
				['i0', 'i1', 'i2'],
				['c:Allies take', 'i0']
			],
			finished3: [],
			finished4: [],
			long: []
		}
	},
	emberholm: {
		prefix: 'eh',
		lists: {
			c: 'svg [role=button][aria-pressed]',
			s: 'svg .side[role=button]',
			x: 'svg .hex[role=button]',
			r: '[aria-label="Your resources"] button',
			d: '[aria-label="Your development cards"] button',
			o: '[aria-label="The other players"] button',
			i: '[aria-label="Improvements"] button'
		},
		states: {
			opening: [['c0'], ['c0', 's0'], ['c0', 'c:Cancel']],
			main: [
				['c:Road', 's0'],
				['c:Settlement', 'c0'],
				['c:City', 'c0'],
				['c:Trade'],
				['c:Dev card'],
				['d0'],
				['r0']
			],
			offer: [['c:Accept'], ['c:Decline']],
			open: [['c:Withdraw']],
			taking: [["c:I'll take it"], ['c:Decline']],
			discard: [['r0'], ['r0', 'r1'], ['r0', 'c:Discard']],
			robber: [['x0'], ['x0', 'c:Cancel']],
			large: [],
			second: [['c:Road', 's0']],
			finished: [],
			ashMain: [['c:Road', 's0'], ['c:City', 'c0'], ['c:Guards'], ['i0']],
			ashNear: [],
			ashAnswer: [],
			ashCity: [['i0'], ['i1']],
			ashSecond: [['c:Road', 's0']],
			ashHeld: [],
			ashLost: [],
			tideMain: [['c:Road', 's0'], ['c:Ship', 's0'], ['c:Settlement', 'c0'], ['x0']],
			tidePick: [['r0']],
			tideFog: [['c:Ship', 's0']],
			tideAsh: [['c:Road', 's0'], ['c:Guards']],
			tideSix: [],
			tideWeavers: [],
			tideKin: [['c:Ship', 's0']],
			tideWorks: [],
			tideKeeps: [['c:Ship', 's0']]
		}
	},
	marchwall: {
		prefix: 'mw',
		lists: {
			s: 'svg [role=button][aria-label^="Place the tile"]',
			p: 'svg [role=button][aria-label^="Send a"]',
			t: '[aria-label="Turn your tile"]'
		},
		states: {
			place: [['s0'], ['t0', 't0'], ['s0', 'c:Cancel'], ['s0', 't0'], ['s1', 'c:Next']],
			closing: [
				['s0', 'c:Next', 'p0'],
				['s0', 'c:Next', 'c:No follower']
			],
			deploy: [
				['s0', 'c:Next', 'p0'],
				['s0', 'c:Next', 'p0', 'c:Pick another'],
				['s0', 'c:Next', 'c:Move tile']
			],
			waiting: [],
			finished: [['c:Look at the map']]
		}
	},
	quayside: {
		prefix: 'qs',
		lists: {
			d: '[aria-label="Your deeds"] button',
			t: '[aria-label="Your tiles"] button',
			l: 'svg [role=button]',
			o: '[aria-label="Make an offer"] button'
		},
		states: {
			keeping: [['d0'], ['d0', 'd1'], ['d0', 'd0']],
			trading: [['c:Accept'], ['c:Decline'], ['c:Make an offer'], ['c:Done'], ['l0']],
			open: [['c:Make an offer', 'o1'], ['c:Done']],
			building: [['t0'], ['t0', 'l0'], ['l0'], ['c:Build nothing']],
			payout: [],
			news: [],
			finished: []
		}
	},
	driftwake: {
		prefix: 'dw',
		lists: {
			j: '[aria-label="Jobs on the Board"] button',
			y: '[aria-label^="The Yard"] button',
			w: '[aria-label="Crew for hire"] button',
			h: '[aria-label="Your hand"] button',
			s: '.choices button'
		},
		states: {
			planning: [
				['j0'],
				['j0', 'j1'],
				['j0', 'j0'],
				['c:Take a job alone', 'j0'],
				['c:Negotiate a job', 'j0'],
				['y0'],
				['w0'],
				['c:Hold dock'],
				['c:Swap a job', 'j0'],
				['c:Buy'],
				['c:Swap the Yard', 'y0'],
				['c:Use a module']
			],
			holdDock: [['s0'], ['s0', 'c:Undo'], ['y0'], ['w0']],
			negotiate: [['c:Propose terms'], ['c:Go alone'], ['c:Give up']],
			invited: [['c:Agree'], ['c:Decline'], ['c:Agree', 'c:Undo']],
			execute: [['h0'], ['h0', 'h0'], ['c:Hand the floor']],
			ally: [['h0']],
			peek: [['s0']],
			rewards: [['s0']],
			refit: [['s0']],
			buying: [['y0'], ['w0'], ['y0', 'y0']],
			ambitions: [['c:Claim none'], ['c:Claim none', 'c:Undo']],
			over: [],
			duel: [['h0'], ['c:Hire a hand'], ['c:Hire a hand', 'w3']],
			duelOver: [],
			solo: [['h0'], ['c:Hire a hand'], ['c:Clear a module'], ['y0']],
			soloOver: [],
			five: [['h0'], ['c:Hand the floor', 's0']],
			long: []
		}
	},
	taproom: {
		prefix: 'tp',
		lists: {
			c: '[aria-label="The coaster in front of you"] button',
			d: '[aria-label="Your dice"] button',
			g: '[aria-label="Guests"] button',
			k: '[aria-label="Tavern cards"] button',
			s: '[data-board-seat] button'
		},
		states: {
			draft: [['c0'], ['c0', 'c:Cancel']],
			plan: [['d0'], ['d0', 's0']],
			serve: [
				['c:Buy a card'],
				['c:Buy a card', 'k0'],
				['c:Recruit a Guest'],
				['c:Flip a tile'],
				['c:Recruit Nobles'],
				['c:Counter Guest']
			],
			waiting: [],
			finished: []
		}
	}
};

/**
 * Takes one step on `page`: `c:<text>` clicks a button by its words or label; `<list><n>` the n-th
 * live element of a named list. Returns what was clicked, or null when nothing matched.
 */
export function press(page: Page, step: string, lists: Walks['lists']) {
	return page.evaluate(
		(step, lists) => {
			const words = (e: Element) => e.textContent!.replace(/\s+/g, ' ').trim();
			const live = (e: Element) =>
				!(e as HTMLButtonElement).disabled &&
				e.getClientRects().length > 0 &&
				!e.closest('nav, [data-mat-seat], [inert]');
			let el: Element | undefined;
			if (step.startsWith('c:')) {
				const t = step.slice(2);
				const all = [...document.querySelectorAll('button')].filter(live);
				const find = (f: (s: string) => boolean) =>
					all.find((x) => f(words(x)) || f(x.getAttribute('aria-label') ?? ''));
				el = find((s) => s === t) ?? find((s) => s.startsWith(t));
			} else {
				const [, key, n] = step.match(/^([a-z]+)(\d+)$/) ?? [];
				const css = lists[key];
				if (!css) throw new Error(`no list for step ${step}`);
				el = [...document.querySelectorAll(css)].filter(live)[Number(n)];
			}
			el?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
			return el ? (el.getAttribute('aria-label') ?? words(el)).slice(0, 60) : null;
		},
		step,
		lists
	);
}
