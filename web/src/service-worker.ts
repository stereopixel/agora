/// <reference types="@sveltejs/kit" />
/// <reference no-default-lib="true"/>
/// <reference lib="esnext" />
/// <reference lib="webworker" />
/**
 * The site's service worker has one job: move notifications (lib/notify). Android Chrome and an
 * iPhone Home Screen app only show notifications through one. It caches nothing and has no fetch
 * handler, so the site loads exactly as it would without it.
 */
const sw = self as unknown as ServiceWorkerGlobalScope;

sw.addEventListener('install', () => void sw.skipWaiting());
sw.addEventListener('activate', (e) => e.waitUntil(sw.clients.claim()));

/** Brings back the tab with that table (same room code), or opens it. */
sw.addEventListener('notificationclick', (e) => {
	e.notification.close();
	const url: string | undefined = e.notification.data?.url;
	e.waitUntil(
		(async () => {
			const code = url ? new URL(url).searchParams.get('code') : null;
			const open = await sw.clients.matchAll({ type: 'window', includeUncontrolled: true });
			const tab =
				open.find((c) => code && new URL(c.url).searchParams.get('code') === code) ?? open[0];
			if (tab) await tab.focus();
			else if (url) await sw.clients.openWindow(url);
		})()
	);
});
