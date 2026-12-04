/** The named areas of your side of the table, and what each one's heading explains. Pure. */
import { RULES } from './data.js';

export interface ZoneWords {
	title: string;
	help: string;
}

export const HAND_ZONE: ZoneWords = {
	title: 'Your hand',
	help: 'Action cards, secret to you. Playing one costs an Action. A job ends with your whole hand discarded and a fresh one drawn.'
};
export const ACTIONS_ZONE: ZoneWords = {
	title: 'Actions',
	help: 'Everything a turn offers. A greyed one says why not. Moves that spend or commit wait for your confirm.'
};
export const MODULES_ZONE: ZoneWords = {
	title: 'Your modules',
	help: `${RULES.sockets} sockets. Modules work on every job you take part in; a fifth replaces one.`
};
export const AMBITIONS_ZONE: ZoneWords = {
	title: 'Your ambitions',
	help: 'Secret goals worth 1 Renown each. Claim one at the end of the turn you meet it.'
};
