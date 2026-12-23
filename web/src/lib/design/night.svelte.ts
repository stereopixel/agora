/** Whether this browser shows the site dark now, so a look opens on the side its visitor will play. */
import { MediaQuery } from 'svelte/reactivity';
import { prefs } from '#lib/prefs.svelte.js';

const dark = new MediaQuery('(prefers-color-scheme: dark)', false);
export const siteNight = {
	get on() {
		return prefs.theme === 'dark' || (prefs.theme !== 'light' && dark.current);
	}
};
