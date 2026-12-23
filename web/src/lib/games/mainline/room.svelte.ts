/** How much height the screen has, the same line for every part of the table. */
import { innerHeight } from 'svelte/reactivity/window';

const height = () => innerHeight.current ?? 900;

export const room = {
	/** A phone on its side. */
	get short() {
		return height() < 560;
	},
	/** A tablet, or a small window. */
	get low() {
		return height() < 820;
	}
};
