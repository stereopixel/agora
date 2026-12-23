/**
 * Move notifications, the pure part: whether to show one and what it says. The browser part is
 * `turn.svelte.ts`; the hook is `useSounds({ myTurn })` (games/sounds.svelte.ts), so every table
 * gets it without code of its own.
 */

/** An online table this browser is seated at. Practice tables and the tutorial never set one. */
export interface LiveTable {
	code: string;
	title: string;
}

export interface NotifyState {
	table: LiveTable | null;
	/** The "Notify me when it's my move" setting. */
	pref: boolean;
	permission: NotificationPermission | 'unsupported';
	/** The tab is in the background (`document.hidden`). */
	hidden: boolean;
	/** The window has focus (`document.hasFocus()`). */
	focused: boolean;
}

/** Only for a live table, with the setting on and permission granted, and only when the player isn't looking. */
export function shouldNotify(s: NotifyState): boolean {
	return !!s.table && s.pref && s.permission === 'granted' && (s.hidden || !s.focused);
}

export function notifyText(table: LiveTable): { title: string; body: string } {
	return { title: "It's your move", body: `${table.title} · table ${table.code}` };
}

export const notifyTag = (code: string) => `agora-turn-${code}`;

/** Why notifications can't work in this browser, or null when they can. */
export function unsupportedReason(env: {
	notification: boolean;
	ios: boolean;
	standalone: boolean;
}): string | null {
	if (env.ios && !env.standalone)
		return 'On iPhone and iPad, add Agora to your Home Screen (Share → Add to Home Screen) to get notifications.';
	if (!env.notification) return "This browser can't show notifications.";
	return null;
}
