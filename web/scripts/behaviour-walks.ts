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
			d: '[data-dev-hand] button',
			o: '[aria-label="The other players"] button',
			i: '[aria-label="City improvements"] button'
		},
		states: {
			opening: [['c0'], ['c0', 's0'], ['c0', 'c:Cancel']],
			main: [
				['c:Road', 's0'],
				['c:Settlement', 'c0'],
				['c:City', 'c0'],
				['c:Trade'],
				['c:Trade', 'c:Bank'],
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
			ashMain: [['c:Road', 's0'], ['c0'], ['c0', 'c:Cancel'], ['d0'], ['i0']],
			ashNear: [],
			ashAnswer: [],
			ashCity: [['i0'], ['i1']],
			ashSecond: [['c:Road', 's0']],
			ashHeld: [],
			ashLost: [],
			tideMain: [['c:Road', 's0'], ['c:Ship', 's0'], ['c:Settlement', 'c0'], ['x0']],
			tidePick: [['r0']],
			tideFog: [['c:Ship', 's0']],
			tideAsh: [['c:Road', 's0'], ['c0'], ['d0']],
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
			t: '[aria-label="Turn your tile"]',
			f: '[aria-label="Send a follower"] button',
			h: '[data-tut="claims"] button',
			r: '[aria-label$="followers on the map"]'
		},
		states: {
			place: [['s0'], ['t0', 't0'], ['s0', 'c:Take it back'], ['s0', 't0'], ['h0'], ['r0']],
			closing: [['s0'], ['s0', 'p0']],
			deploy: [['s0'], ['s0', 'p0'], ['s0', 'f0'], ['s0', 'p0', 'c:Take it back']],
			waiting: [['h0'], ['r0']],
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
			j: '[data-tut^="contract-"]:not([data-tut="contract-now"]) button',
			y: '[data-tut^="armory-"] button',
			w: '[data-tut^="crew-"] button',
			h: '[aria-label="Hand"] button, [data-hand] button',
			p: '[data-tut="my-ship"] button',
			s: '[data-tut="chooser"] button',
			t: '[role="tab"][data-place]',
			o: '[data-tut="terms"] button'
		},
		states: {
			planning: [
				['j0'],
				['j0', 'j1'],
				['j0', 'j0'],
				['j0', 'c:Take it alone'],
				['t2'],
				['c:Stay at base']
			],
			stayAtBase: [['s0'], ['s0', 'c:Undo'], ['t2']],
			negotiate: [['o0'], ['o0', 'o1'], ['c:Go alone'], ['c:Give up']],
			invited: [['c:Decline'], ['t0'], ['o1']],
			execute: [['h0'], ['h0', 'c:Undo'], ['t0'], ['t2']],
			ally: [['h0']],
			peek: [['s0']],
			rewards: [['s0']],
			refit: [['s0']],
			buying: [['y0'], ['w0'], ['y0', 'y1'], ['t0']],
			objectives: [['c:Claim none'], ['c:Go on']],
			over: [],
			duel: [['h0'], ['t0']],
			duelOver: [],
			solo: [['h0'], ['t2']],
			soloOver: [],
			five: [['h0'], ['c:Hand the floor']],
			long: []
		}
	},
	taproom: {
		prefix: 'tp',
		lists: {
			b: '[data-tut^="bonus:"]',
			c: '[data-tut^="coaster:"]',
			d: '[data-tut^="die:"]',
			t: '[data-tut^="table:"]',
			i: '[data-tut^="improve:"]',
			k: '[data-tut^="tavern:"]',
			g: '[data-tut^="guest:"]',
			n: '[data-tut^="noble:"]',
			r: '[data-tut^="rival:"]'
		},
		states: {
			bonus: [['b0'], ['b0', 'b1']],
			draw: [],
			draft: [['c0'], ['c0', 'c0']],
			plan: [['d0'], ['d0', 'c:Put it back'], ['t2']],
			four: [['d0'], ['r0'], ['r0', 'c:Back to yours']],
			serve: [['c:Move dice'], ['c:Move dice', 't1'], ['k0']],
			spend: [['k0'], ['k0', 'k0'], ['g1'], ['n0'], ['i5'], ['c:+1 space']],
			denied: [['t0']],
			waiting: [['r0']],
			free: [],
			finished: []
		}
	},
	colossi: {
		prefix: 'co',
		lists: {
			h: '[data-tut="hand"] button',
			d: '[data-tut^="deed:"]:not(:disabled)',
			w: '[data-tut^="way:"]',
			s: '[data-tut="sides"] button'
		},
		states: {
			sides: [['s0'], ['s1']],
			first: [['h0'], ['h0', 'd0'], ['h0', 'h0'], ['h1', 'h2']],
			lastPick: [['h0'], ['h1', 'd0']],
			war: [['h0'], ['h4']],
			ways: [['h0'], ['h0', 'w1'], ['h0', 'w1', 'd0'], ['h3']],
			chosen: [],
			three: [['h0']],
			sevenEarly: [['h4']],
			seven: [['h0']],
			finished: [],
			finishedSeven: []
		}
	},
	mainline: {
		prefix: 'ml',
		lists: {
			o: '[data-tut^="offer:"]',
			r: '[data-tut^="route:"][role="button"]',
			c: '[data-tut^="city:"][role="button"]',
			w: '[data-tut^="way:"]',
			p: '[data-tut^="rival:"]'
		},
		states: {
			first: [['o0'], ['o0', 'o1'], ['o0', 'o0']],
			opening: [['c:Route'], ['c:Route', 'r0']],
			turn: [['c:Route'], ['c:Route', 'r0'], ['c:Station'], ['c:Station', 'c0'], ['p0']],
			second: [],
			tunnel: [['w0']],
			tunnelStuck: [],
			tickets: [['o0']],
			waiting: [['p0']],
			last: [['c:Route'], ['c:Route', 'r0', 'w1']],
			five: [['c:Route']],
			finished: []
		}
	},
	hedgerow: {
		prefix: 'hg',
		lists: {
			h: '[data-tut^="card:"] button',
			u: '[data-use]:not([disabled])',
			s: '.space.open',
			b: '[data-spot] button:not([disabled])',
			d: '[data-die]:not([disabled])',
			f: '[data-food]:not([disabled])',
			y: 'div[data-tut^="study:"] button, button[data-tut^="study:"]',
			t: '[data-path] button'
		},
		states: {
			keep: [['h0'], ['h0', 'h1', 'f0', 'f1', 'f2', 'y0'], ['h0', 'h0'], ['y0', 'y1']],
			opening: [['h0']],
			turn: [['h0'], ['h1', 's0'], ['c:Round goals']],
			late: [['h0']],
			bigHand: [['h0'], ['h7']],
			dice: [['d0']],
			alike: [['c:Roll all five']],
			lay: [['b0'], ['b0', 'b0']],
			draw: [['t0']],
			extra: [['h0']],
			swap: [],
			confirm: [],
			any: [['f0']],
			copy: [['b0']],
			more: [['h0']],
			study: [],
			deal: [],
			drop: [['h0'], ['h0', 'h0']],
			waiting: [],
			five: [['h0']],
			alone: [],
			finished: [],
			aloneFinished: [],
			aloneLost: []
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
