/** Emberholm's renders (`art/emberholm`), preloaded when the table's chunk loads. */
import { Renders } from '../renders.svelte.js';
import index from './renders.json';

export const ART = new Renders('/art/emberholm', index);
