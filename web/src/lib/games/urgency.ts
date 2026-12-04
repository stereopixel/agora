/** How loudly a table's prompt asks (`design/Prompt` `urgency`). Pure. */
export interface Moment {
	tone: 'turn' | 'wait' | 'work' | 'alert';
	busy: boolean;
	/** Your own turn with nothing forced on you: you can take your time. */
	open: boolean;
}

export function urgency(m: Moment): 'urgent' | 'open' | undefined {
	if (m.tone !== 'turn' || m.busy) return undefined;
	return m.open ? 'open' : 'urgent';
}
