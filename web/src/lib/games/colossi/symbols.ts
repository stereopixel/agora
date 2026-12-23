/**
 * Colossi's symbols (`#lib/design/symbols.ts`): the one drawing of each thing, wherever it shows.
 * The painted set replaces the goods and the marks (`paint.ts`); these are what they are painted
 * after, and what stands in for them.
 */
import { symbolSet } from '#lib/design/symbols.js';

const box = '0 0 24 24';

export const CS = symbolSet({
	of: {
		cedar: {
			name: ['cedar', 'cedar'],
			glyph: {
				viewBox: box,
				fill: true,
				d: 'M12 2 17 8h-2.500L19 13h-3l4.500 5.500H13.500V22h-3v-3.500H3.500L8 13H5l4.500-5H7z'
			}
		},
		granite: {
			name: ['granite', 'granite'],
			glyph: { viewBox: box, fill: true, d: 'M8 5h8v6H8zM3 13h8.300v6H3zM12.700 13H21v6h-8.300z' }
		},
		copper: {
			name: ['copper', 'copper'],
			glyph: {
				viewBox: box,
				fill: true,
				d: 'M4 4c4 2.500 12 2.500 16 0-2.500 4-2.500 12 0 16-4-2.500-12-2.500-16 0C6.500 16 6.500 8 4 4z'
			}
		},
		salt: {
			name: ['salt', 'salt'],
			glyph: {
				viewBox: box,
				fill: true,
				d: 'M12 3 21 20H3zM12 8.500 9.500 13.500 12 15l2.500-1.500z'
			}
		},
		dye: {
			name: ['dye', 'dye'],
			glyph: {
				viewBox: box,
				fill: true,
				d: 'M12 2.500c4 5.500 6.500 8.500 6.500 12a6.500 6.500 0 0 1-13 0c0-3.500 2.500-6.500 6.500-12z'
			}
		},
		faience: {
			name: ['faience', 'faience'],
			glyph: {
				viewBox: box,
				fill: true,
				d: 'M8.500 3h7v2.200l-1.200 1.300C17.500 8 19 10.500 19 13.200c0 3.300-2 5.800-4.200 7.800H9.200C7 19 5 16.500 5 13.200 5 10.500 6.500 8 9.700 6.500L8.500 5.200z'
			}
		},
		incense: {
			name: ['incense', 'incense'],
			glyph: {
				viewBox: box,
				fill: true,
				d: 'M4 12h16c0 3.500-2 6-5 7v2H9v-2c-3-1-5-3.500-5-7zM11 10.500C8.500 8 13.500 6.500 11 3c4.500 2.500 1.500 5 3 7.500z'
			}
		},
		coin: {
			name: ['coin', 'coins'],
			glyph: {
				viewBox: box,
				fill: true,
				d: 'M12 2.500a9.500 9.500 0 1 0 0 19 9.500 9.500 0 0 0 0-19zM12 5a7 7 0 1 1 0 14 7 7 0 0 1 0-14zM12 7.500 16 12l-4 4.500L8 12z'
			}
		},
		point: {
			name: ['point', 'points'],
			glyph: {
				viewBox: box,
				fill: true,
				d: 'M12 22C5.500 21.500 1.500 17 2 11l2.500 1.500L3.500 7l3 1.500L6.500 3c3 1.500 3.500 4.500 2 7-1 3.500 0 6.500 3.500 8 3.500-1.500 4.500-4.500 3.500-8-1.500-2.500-1-5.500 2-7v5.500l3-1.500-1 5.500L22 11c.500 6-3.500 10.500-10 11z'
			}
		},
		strength: {
			name: ['strength', 'strength'],
			glyph: {
				viewBox: box,
				fill: true,
				d: 'M12 2 20.500 5v6.500c0 5-3.500 8.500-8.500 10.500-5-2-8.500-5.500-8.500-10.500V5z'
			}
		},
		stage: {
			name: ['stage', 'stages'],
			glyph: { viewBox: box, fill: true, d: 'M9 4h6v5H9zM6 10h12v5H6zM3 16h18v5H3z' }
		},
		stars: {
			name: ['Stars sign', 'Stars signs'],
			glyph: {
				viewBox: box,
				fill: true,
				d: 'M12 2l2.700 6.700L22 9.300l-5.500 4.700 1.800 7L12 17.200 5.700 21l1.800-7L2 9.300l7.300-.600z'
			}
		},
		numbers: {
			name: ['Numbers sign', 'Numbers signs'],
			glyph: {
				viewBox: box,
				fill: true,
				d: 'M3 3h2.500v18H3zM18.500 3H21v18h-2.500zM5.500 6h13v1.500h-13zM5.500 16.500h13V18h-13zM5.500 11.200h13v1.600h-13zM7.500 4.500h3v4.500h-3zM13.500 9.700h3v4.600h-3zM7.500 15h3v4.500h-3z'
			}
		},
		healing: {
			name: ['Healing sign', 'Healing signs'],
			glyph: {
				viewBox: box,
				fill: true,
				d: 'M12 21.500C12 14 7.500 13 3 13c0 5 3.500 8.500 9 8.500zM12 21.500C12 14 16.500 13 21 13c0 5-3.500 8.500-9 8.500zM12 15C8 11 8.500 6 12 2c3.500 4 4 9 0 13z'
			}
		},
		raw: {
			name: ['raw material building', 'raw material buildings'],
			glyph: {
				viewBox: box,
				fill: true,
				d: 'M4 8.500C8 3.500 16 3.500 20 8.500l-1.700 1.300c-1.500-1.800-3.300-2.800-5-3.200V21h-2.600V6.600c-1.700.400-3.500 1.400-5 3.200z'
			}
		},
		craft: {
			name: ['craft building', 'craft buildings'],
			glyph: {
				viewBox: box,
				fill: true,
				d: 'M9 3h6v2l-1 1.500h3.500c2 0 3.500 1.500 3.500 3.500s-1.800 3.600-4 3.700L15 19v2H9v-2l-2-5.300c-2.200-.100-4-1.700-4-3.700s1.500-3.500 3.500-3.500H10L9 5zM6.500 8.500a1.500 1.500 0 1 0 0 3zM17.500 8.500v3a1.500 1.500 0 1 0 0-3z'
			}
		},
		civic: {
			name: ['civic building', 'civic buildings'],
			glyph: {
				viewBox: box,
				fill: true,
				d: 'M12 2.500 22 8v2H2V8zM4 11h3v7H4zM10.500 11h3v7h-3zM17 11h3v7h-3zM2 19h20v2.500H2z'
			}
		},
		trade: {
			name: ['trade building', 'trade buildings'],
			glyph: {
				viewBox: box,
				fill: true,
				d: 'M11 2.500h2V5h7v2h-1l3 7c-.500 2-2 3-4 3s-3.500-1-4-3l3-7h-4v12h4v2.500H7V19h4V7H7l3 7c-.500 2-2 3-4 3s-3.500-1-4-3l3-7H4V5h7z'
			}
		},
		war: {
			name: ['war building', 'war buildings'],
			glyph: {
				viewBox: box,
				fill: true,
				d: 'M2.500 2.500 7 3l5 5.500L17 3l4.500-.500L21 7l-5.500 5 3 3L20 13.500l1.500 1.500-2.300 2.300 2.300 2.200-2 2-2.200-2.300L15 21.500 13.500 20l1.500-1.500-3-3-3 3 1.500 1.500L9 21.500l-2.300-2.300-2.200 2.300-2-2 2.300-2.200L2.500 15 4 13.500 5.500 15l3-3L3 7z'
			}
		},
		learning: {
			name: ['learning building', 'learning buildings'],
			glyph: {
				viewBox: box,
				fill: true,
				d: 'M5 3h14v3h-2v12h2v3H5v-3h2V6H5zM9.500 8v1.700h5V8zM9.500 11.200v1.700h5v-1.700zM9.500 14.400v1.700h5v-1.700z'
			}
		},
		guild: {
			name: ['guild', 'guilds'],
			glyph: {
				viewBox: box,
				fill: true,
				d: 'M5 2h14v14l-7 6-7-6zM12 6.200 13.500 9.500 17 9.800l-2.700 2.300.900 3.500L12 13.700l-3.200 1.900.900-3.500L7 9.800l3.500-.300z'
			}
		},
		victory: {
			name: ['victory', 'victories'],
			glyph: { viewBox: box, fill: true, d: 'M5 2h2v2h12l-3.500 4.500L19 13H7v9H5z' }
		},
		chain: {
			name: ['building built free by another', 'buildings built free by others'],
			glyph: {
				viewBox: box,
				d: 'M10 14a4 4 0 0 1 0-5.600l3-3a4 4 0 0 1 5.600 5.600L17 12.600M14 10a4 4 0 0 1 0 5.600l-3 3A4 4 0 0 1 5.400 13L7 11.400'
			}
		}
	}
});

export type CoSymbol = keyof typeof CS.of;
