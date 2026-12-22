/**
 * Painted backgrounds for stylesheets. A `.css` rule can't know the art root (the published
 * bucket, or the shown skin's set), so a literal `/art/<game>/storybook/x.webp` in a style block
 * breaks wherever the set isn't served from this site. A table calls `artVars` once with its
 * pictures' URLs (from its `paint`, under the root it provided); they become `--art-<name>`
 * custom properties on the document root, so every component below it, and its dialogs in the top
 * layer, reads `var(--art-<name>)`.
 */
import { cssUrl } from './art.js';

export function artVars(urls: () => Record<string, string>): void {
	$effect(() => {
		const style = document.documentElement.style;
		const set = urls();
		for (const [name, url] of Object.entries(set)) style.setProperty(`--art-${name}`, cssUrl(url));
		return () => {
			for (const name of Object.keys(set)) style.removeProperty(`--art-${name}`);
		};
	});
}
