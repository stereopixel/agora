/** What an event says in the log and the kept updates. Pure. */
import type { PublicView } from '#lib/engine/driftwake.js';
import { RULES, faceName, job, moduleDef } from './data.js';

/** One log line for an event, or null for the ones that say nothing. */
export function eventText(
	e: PublicView['events'][number],
	me: number,
	name: (seat: number) => string
): string | null {
	/** "You held dock" / "Ada held dock"; `v` is the verb for others, `you` for you. */
	const who = (s: number, v: string, you = v) => (s === me ? `You ${you}` : `${name(s)} ${v}`);
	switch (e.type) {
		case 'turn':
			return e.seat === me ? 'You are Captain' : `${name(e.seat)} is Captain`;
		case 'swappedJob':
			return `${who(e.seat, 'swapped')} ${job(e.job).name}${e.paid ? ' (1 Scrip)' : ''}`;
		case 'heldDock':
			return who(e.seat, 'held dock');
		case 'negotiating':
			return `${who(e.seat, 'negotiates', 'negotiate')} ${job(e.job).name}`;
		case 'proposed':
			return who(e.seat, 'proposed terms');
		case 'accepted':
			return who(e.seat, 'agreed');
		case 'declined':
			return who(e.seat, 'declined');
		case 'gaveUp':
			return `${who(e.seat, 'gave up on')} ${job(e.job).name}`;
		case 'launched':
			return `${job(e.job).name} launched: ${e.shares.map((s) => (s.seat === me ? 'you' : name(s.seat))).join(', ')}`;
		case 'rolled':
			return `${who(e.seat, 'rolled')} ${e.dice.join(', ')}`;
		case 'played':
			return `${who(e.seat, 'played')} ${faceName(e.face)}`;
		case 'hired':
			return `${who(e.seat, 'hired')} ${faceName(e.face)}`;
		case 'trashed':
			return `${who(e.seat, 'trashed')} ${faceName(e.face)}`;
		case 'done':
			return `${job(e.job).name} ${e.success ? 'done' : 'failed'}`;
		case 'paid': {
			const got = [e.renown && `${e.renown} Renown`, e.scrip && `${e.scrip} Scrip`].filter(Boolean);
			return got.length ? `${who(e.seat, 'got', 'got')} ${got.join(', ')}` : null;
		}
		case 'peril':
			return e.lost ? `${who(e.seat, 'lost')} ${e.lost} Renown to peril` : null;
		case 'installed':
			return `${who(e.seat, 'installed')} ${moduleDef(e.module).name}`;
		case 'removed':
			return `${who(e.seat, 'removed')} ${moduleDef(e.module).name}`;
		case 'bought':
			// a crew card may also be a free bonus, so only a module says its price
			if (e.crew !== null) return `${who(e.seat, 'hired')} ${RULES.crew[e.crew].name}`;
			if (e.module === null) return null;
			return `${who(e.seat, 'bought')} ${moduleDef(e.module).name} for ${moduleDef(e.module).cost} Scrip`;
		case 'used':
			return `${who(e.seat, 'used')} ${RULES.modules.find((m) => m.ability === e.module)?.name ?? 'a module'}`;
		case 'drew':
			return `${who(e.seat, 'drew')} ${e.count} card${e.count === 1 ? '' : 's'}`;
		case 'floor':
			return who(e.seat, 'has the floor', 'have the floor');
		case 'firstCaptain':
			return `${who(e.seat, 'rolled')} the least peril and ${e.seat === me ? 'start' : 'starts'}`;
		case 'claimed':
			return `${who(e.seat, 'claimed')} ${RULES.ambitions[e.ambition].name}`;
		case 'forfeit':
			return who(e.seat, 'forfeits', 'forfeit');
		default:
			return null;
	}
}

/**
 * The last thing `seat` did, without their name, for the line on their mat. Drawing cards and
 * taking the floor say nothing there: everyone draws as a turn ends.
 */
export function lastLine(events: PublicView['events'], seat: number): string | null {
	for (let i = events.length - 1; i >= 0; i--) {
		const e = events[i];
		if (!('seat' in e) || e.seat !== seat || e.type === 'drew' || e.type === 'floor') continue;
		const text = eventText(e, -1, () => '')?.trim();
		if (text) return text[0].toUpperCase() + text.slice(1);
	}
	return null;
}
