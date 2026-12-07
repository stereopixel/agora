/** Marchwall's Blender renders (`art/marchwall`): each layout in each turn, the followers, and the
 * plants and boulders for the land round the board (`props.ts`). */
import { Renders } from '../renders.svelte.js';
import index from './renders.json';

export const ART = new Renders('/art/marchwall', index);
