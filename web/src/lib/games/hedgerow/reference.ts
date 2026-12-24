/** Pure data for Hedgerow's Play page (`Reference.svelte`). */
import type { Points } from '#lib/design/rulebook/PointCards.svelte';
import type { Sign } from './symbols.js';

export const TURN: readonly { title: string; text: string; sign: Sign }[] = [
	{
		title: 'Play a bird',
		text: 'Pay its food, and eggs from the 2nd space on. Its Arrives power works.',
		sign: 'card'
	},
	{ title: 'Copse', text: 'Take dice from the birdfeeder, then its birds call.', sign: 'copse' },
	{ title: 'Meadow', text: 'Lay eggs on your birds, then its birds call.', sign: 'meadow' },
	{ title: 'Mere', text: 'Draw birds, then its birds call.', sign: 'mere' }
];

export const SCORING: Points[] = [
	{ name: 'Birds', value: '+', per: 'the number on each' },
	{ name: 'Field studies', value: '+', per: 'what each says' },
	{ name: 'Round goals', value: '+', per: 'counted at the end of each round' },
	{ name: 'Eggs', value: '1', per: 'each' },
	{ name: 'Stored food', value: '1', per: 'each' },
	{ name: 'Tucked cards', value: '1', per: 'each' }
];
