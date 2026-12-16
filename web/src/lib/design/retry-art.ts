/**
 * Pictures that fail to load try again. Painted art comes from the art bucket through the site
 * (`docs/deploy.md`, "Painted art"): a dropped connection or a deploy in progress can fail one
 * file, and a board would show the browser's broken-picture icon until the page is reloaded.
 * Installed once for the whole site (`routes/+layout.svelte`): it listens for load errors in the
 * capture phase (they don't bubble), so every `<img>` and SVG `<image>` of painted art is covered
 * without each table doing anything. A failed picture is hidden (never the broken icon) and asked
 * for again a few times, each time at a new URL (`r=<n>`), so no cache hands back the failure.
 */

/** How long to wait before each new try, in ms. */
export const WAITS = [1000, 3000, 8000];

/** `url` without the retry's own `r` parameter: the picture a component asked for. */
export function baseOf(url: string): string {
	const [path, hash] = splitHash(url);
	const [head, query = ''] = path.split('?');
	const params = new URLSearchParams(query);
	params.delete('r');
	const q = params.toString();
	return `${head}${q ? `?${q}` : ''}${hash}`;
}

/** The URL of try `n` of `url`. */
export function nextTry(url: string, n: number): string {
	const [path, hash] = splitHash(baseOf(url));
	return `${path}${path.includes('?') ? '&' : '?'}r=${n}${hash}`;
}

function splitHash(url: string): [string, string] {
	const i = url.indexOf('#');
	return i < 0 ? [url, ''] : [url.slice(0, i), url.slice(i)];
}

type Picture = HTMLImageElement | SVGImageElement;

const attr = (el: Picture) => (el instanceof HTMLImageElement ? 'src' : 'href');

/** Starts retrying failed pictures whose URL `wanted` accepts; returns how to stop. Each try is
 * fetched off the page first (`Image`), and the picture shown again only once a try has loaded:
 * an SVG `<image>` doesn't reliably report its own load. */
export function retryArt(wanted: (url: string) => boolean): () => void {
	const trying = new WeakSet<Picture>();
	const picture = (t: EventTarget | null): t is Picture =>
		t instanceof HTMLImageElement ||
		(typeof SVGImageElement !== 'undefined' && t instanceof SVGImageElement);

	function failed(e: Event) {
		const el = e.target;
		if (!picture(el) || trying.has(el)) return;
		const url = el.getAttribute(attr(el)) ?? '';
		if (!url || !wanted(url)) return;
		const base = baseOf(url);
		el.style.visibility = 'hidden';
		trying.add(el);
		const attempt = (n: number) =>
			setTimeout(
				() => {
					// the component asked for another picture meanwhile: that one stands
					if (baseOf(el.getAttribute(attr(el)) ?? '') !== base) return done();
					const next = nextTry(base, n);
					const img = new Image();
					img.onload = () => {
						if (baseOf(el.getAttribute(attr(el)) ?? '') === base) el.setAttribute(attr(el), next);
						done();
					};
					img.onerror = () => (n < WAITS.length ? attempt(n + 1) : trying.delete(el));
					img.src = next;
				},
				WAITS[n - 1]
			);
		const done = () => {
			el.style.visibility = '';
			trying.delete(el);
		};
		attempt(1);
	}
	window.addEventListener('error', failed, true);
	return () => window.removeEventListener('error', failed, true);
}
