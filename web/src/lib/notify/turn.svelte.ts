/**
 * Move notifications, the browser part. The room page names the live table (`notifyTable`); the
 * shared `useSounds({ myTurn })` hook calls `turnStarted` / `turnEnded` on the turn's edges, after
 * a table's story has been told. Shown through the service worker when there is one (needed on
 * Android and in an installed iPhone app), else as a page notification.
 */
import { prefs } from '#lib/prefs.svelte.js';
import { notifyTag, notifyText, shouldNotify, unsupportedReason, type LiveTable } from './turn.js';

export const notifyTable = $state<{ live: LiveTable | null }>({ live: null });

const supported = () => typeof window !== 'undefined' && typeof Notification !== 'undefined';

export function permission(): NotificationPermission | 'unsupported' {
	return supported() ? Notification.permission : 'unsupported';
}

/** Why this browser can't notify, or null. */
export function notifyBlocker(): string | null {
	if (typeof window === 'undefined') return null;
	const ios =
		/iPad|iPhone|iPod/.test(navigator.userAgent) ||
		(navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
	const standalone =
		matchMedia('(display-mode: standalone)').matches ||
		(navigator as { standalone?: boolean }).standalone === true;
	return unsupportedReason({ notification: supported(), ios, standalone });
}

async function registration(): Promise<ServiceWorkerRegistration | null> {
	if (!('serviceWorker' in navigator)) return null;
	try {
		return (await navigator.serviceWorker.getRegistration()) ?? null;
	} catch {
		return null;
	}
}

let page: Notification | null = null;
let shownFor: string | null = null;

export async function turnStarted(): Promise<void> {
	const table = notifyTable.live;
	if (
		!shouldNotify({
			table,
			pref: prefs.notifyTurns,
			permission: permission(),
			hidden: document.hidden,
			focused: document.hasFocus()
		}) ||
		!table
	)
		return;
	const { title, body } = notifyText(table);
	const tag = notifyTag(table.code);
	const opts: NotificationOptions = {
		body,
		tag,
		icon: '/favicon.svg',
		data: { url: location.href }
	};
	shownFor = table.code;
	try {
		const reg = await registration();
		if (reg) await reg.showNotification(title, opts);
		else {
			page = new Notification(title, opts);
			page.onclick = () => {
				window.focus();
				page?.close();
			};
		}
	} catch {
		// a browser that refuses (no permission after all, or page notifications not allowed)
	}
}

export async function turnEnded(): Promise<void> {
	const code = shownFor;
	if (!code) return;
	shownFor = null;
	page?.close();
	page = null;
	const reg = await registration();
	for (const n of (await reg?.getNotifications({ tag: notifyTag(code) })) ?? []) n.close();
}

if (typeof document !== 'undefined')
	document.addEventListener('visibilitychange', () => {
		if (!document.hidden) void turnEnded();
	});
