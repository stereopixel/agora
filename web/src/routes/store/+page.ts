import { error } from '@sveltejs/kit';
import { runtimeConfig } from '#lib/config.js';

// Sales are off (STORE=false): this page doesn't exist. Only the browser reads /config.js.
export const load = () => {
	if (!runtimeConfig().store) error(404, 'Not found');
};
