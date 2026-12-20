/**
 * Shared tap-to-explain feedback for blocked actions (`ActionBar`, `ActionTile`, Ashfleet
 * `Guards` / `CityCompact`). Holds the currently displayed reason and clears it after `ms`.
 */
export interface BlockedFeedback {
	readonly told: { id: string; text: string } | null;
	tell: (id: string, text: string) => void;
	clear: () => void;
}

export function useBlockedFeedback(ms = 2600): BlockedFeedback {
	let told = $state<{ id: string; text: string } | null>(null);
	let timer: ReturnType<typeof setTimeout> | undefined;

	return {
		get told() {
			return told;
		},
		tell(id: string, text: string) {
			told = { id, text };
			clearTimeout(timer);
			timer = setTimeout(() => (told = null), ms);
		},
		clear() {
			clearTimeout(timer);
			told = null;
		}
	};
}
