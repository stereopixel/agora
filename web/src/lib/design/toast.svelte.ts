/**
 * Passing notices ("Link copied", "You're hosting now"). Call {@link toast}; the layout's
 * `<Toaster />` shows them for a few seconds.
 */
export type Tone = 'info' | 'good' | 'warn';

export interface Toast {
	id: number;
	text: string;
	tone: Tone;
}

let next = 0;
export const toasts = $state<Toast[]>([]);

export function toast(text: string, tone: Tone = 'info', ms = 3200) {
	const id = ++next;
	// The same text twice in a row just restarts its timer.
	const same = toasts.findIndex((t) => t.text === text);
	if (same >= 0) toasts.splice(same, 1);
	toasts.push({ id, text, tone });
	if (toasts.length > 3) toasts.shift();
	setTimeout(() => {
		const i = toasts.findIndex((t) => t.id === id);
		if (i >= 0) toasts.splice(i, 1);
	}, ms);
}
