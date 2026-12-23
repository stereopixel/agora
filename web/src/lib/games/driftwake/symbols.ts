/**
 * Driftwake's symbols (`#lib/design/symbols.ts`): the one drawing of each thing, wherever it shows.
 * What a contract needs and what a card counts as share a glyph and a colour (`--dw-<name>`); pay
 * has a painted token too.
 */
import { symbolSet } from '#lib/design/symbols.js';
import { paint } from './paint.js';

export const DW = symbolSet({
	href: (id: string) => paint.token(id),
	of: {
		reactor: {
			name: ['Reactor', 'Reactors'],
			glyph: { viewBox: '0 0 24 24', d: 'M13 2 5 13h6l-1 9 8-11h-6z', fill: true }
		},
		thruster: {
			name: ['Thruster', 'Thrusters'],
			glyph: {
				viewBox: '0 0 24 24',
				d: 'M12 2c3 3 4 7 4 11l-4 3-4-3c0-4 1-8 4-11zM9 17l-2 5M15 17l2 5M12 18v4'
			}
		},
		shield: {
			name: ['Shield', 'Shields'],
			glyph: {
				viewBox: '0 0 24 24',
				d: 'M12 2.5 19.5 5v6c0 5-3.2 8.6-7.5 10.5C7.7 19.6 4.5 16 4.5 11V5z',
				fill: true
			}
		},
		damage: {
			name: ['Damage', 'Damage'],
			glyph: {
				viewBox: '0 0 24 24',
				d: 'M12 2l2 6 6-3-3 6 5 2-5 2 3 6-6-3-2 6-2-6-6 3 3-6-5-2 5-2-3-6 6 3z',
				fill: true
			}
		},
		crew: {
			name: ['crew member', 'crew'],
			glyph: {
				viewBox: '0 0 24 24',
				d: 'M12 3.5a3.8 3.8 0 1 0 0 7.6 3.8 3.8 0 0 0 0-7.6zM4.5 21c0-4.4 3.4-7.5 7.5-7.5s7.5 3.1 7.5 7.5'
			}
		},
		miss: {
			name: ['Miss', 'Misses'],
			glyph: { viewBox: '0 0 24 24', d: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM5.6 5.6l12.8 12.8' }
		},
		hazard: {
			name: ['hazard die', 'hazard dice'],
			glyph: {
				viewBox: '0 0 24 24',
				d: 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM8.5 8.5h.01M15.5 15.5h.01M12 12h.01'
			}
		},
		prestige: {
			name: ['Prestige', 'Prestige'],
			glyph: {
				viewBox: '0 0 24 24',
				d: 'M12 3l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.4l-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z',
				fill: true
			},
			art: 'tok-prestige'
		},
		credits: {
			name: ['Credit', 'Credits'],
			glyph: {
				viewBox: '0 0 24 24',
				d: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM14.5 9c-.5-1-1.5-1.5-2.5-1.5-1.5 0-2.5.8-2.5 2s1 1.7 2.5 2 2.5.8 2.5 2-1 2-2.5 2c-1 0-2-.5-2.5-1.5M12 6v1.5M12 16.5V18'
			},
			art: 'tok-credits'
		},
		bonus: {
			name: ['bonus card', 'bonus cards'],
			glyph: {
				viewBox: '0 0 24 24',
				d: 'M4 8h16v4H4zM6 12v9h12v-9M12 8v13M12 8c-2-4-6-4-6-1.5S10 8 12 8zM12 8c2-4 6-4 6-1.5S14 8 12 8z'
			},
			art: 'tok-bonus'
		},
		card: {
			name: ['card', 'cards'],
			glyph: { viewBox: '0 0 24 24', d: 'M7 4h10v14H7zM4 7v14h10' },
			art: 'card-back'
		},
		part: {
			name: ['ship part', 'ship parts'],
			glyph: {
				viewBox: '0 0 24 24',
				d: 'M5 5h14v14H5zM9 9h6v6H9zM9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3'
			}
		},
		objective: {
			name: ['objective', 'objectives'],
			glyph: {
				viewBox: '0 0 24 24',
				d: 'M8 3h8l-2 6h-4zM12 9a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM12 12v6M9 15h6'
			},
			art: 'tok-objective'
		}
	}
});
