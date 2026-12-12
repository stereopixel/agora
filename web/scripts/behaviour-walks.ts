// What `behaviour.ts` records for each game: its design states and the taps tried on each.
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
	marchwall: {
		prefix: 'mw',
		lists: {
			s: 'svg [role=button][aria-label^="Place the tile"]',
			p: 'svg [role=button][aria-label^="Send a"]',
			t: '[aria-label="Turn your tile"]'
		},
		states: {
			place: [['s0'], ['t0', 't0'], ['s0', 'c:Cancel'], ['s0', 't0'], ['s1', 'c:Next']],
			closing: [['s0', 'c:Next', 'p0'], ['s0', 'c:Next', 'c:No follower']],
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
	}
};
