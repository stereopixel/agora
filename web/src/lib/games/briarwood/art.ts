/** Briarwood's renders (`art/briarwood`), preloaded when the table's chunk loads. */
import { Renders } from '../renders.svelte.js';
import index from './renders.json';

export const RENDERS = new Renders('/art/briarwood', index);
/** Board units in one unit of the renders' models. */
export const UNIT = 100;
