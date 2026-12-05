/** What an event says in the log and the kept updates. Pure. */
import type { PublicView } from '#lib/engine/driftwake.js';
import { RULES, faceName, contract, shipPartDef } from './data.js';

/** One log line for an event, or null for the ones that say nothing. */
export function eventText(
	e: PublicView['events'][number],
	me: number,
	name: (seat: number) => string
): string | null {
	/** "You stayed at base" / "Ada stayed at base"; `v` is the verb for others, `you` for you. */
	const who = (s: number, v: string, you = v) => (s === me ? `You ${you}` : `${name(s)} ${v}`);
	switch (e.type) {
		case 'turn':
			return e.seat === me ? 'You are Mission Leader' : `${name(e.seat)} is Mission Leader`;
		case 'swappedContract':
			return `${who(e.seat, 'swapped')} ${contract(e.contract).name}${e.paid ? ' (1 Credits)' : ''}`;
		case 'stayedAtBase':
			return who(e.seat, 'stayed at base');
		case 'negotiating':
			return `${who(e.seat, 'negotiates', 'negotiate')} ${contract(e.contract).name}`;
		case 'proposed':
			return who(e.seat, 'proposed terms');
		case 'accepted':
			return who(e.seat, 'agreed');
		case 'declined':
			return who(e.seat, 'declined');
		case 'gaveUp':
			return `${who(e.seat, 'gave up on')} ${contract(e.contract).name}`;
		case 'launched':
			return `${contract(e.contract).name} launched: ${e.shares.map((s) => (s.seat === me ? 'you' : name(s.seat))).join(', ')}`;
		case 'rolled':
			return `${who(e.seat, 'rolled')} ${e.dice.join(', ')}`;
		case 'played':
			return `${who(e.seat, 'played')} ${faceName(e.face)}`;
		case 'hired':
			return `${who(e.seat, 'hired')} ${faceName(e.face)}`;
		case 'trashed':
			return `${who(e.seat, 'trashed')} ${faceName(e.face)}`;
		case 'done':
			return `${contract(e.contract).name} ${e.success ? 'done' : 'failed'}`;
		case 'paid': {
			const got = [
				e.prestige && `${e.prestige} Prestige`,
				e.credits && `${e.credits} Credits`
			].filter(Boolean);
			return got.length ? `${who(e.seat, 'got', 'got')} ${got.join(', ')}` : null;
		}
		case 'hazard':
			return e.lost ? `${who(e.seat, 'lost')} ${e.lost} Prestige to hazard` : null;
		case 'installed':
			return `${who(e.seat, 'installed')} ${shipPartDef(e.shipPart).name}`;
		case 'removed':
			return `${who(e.seat, 'removed')} ${shipPartDef(e.shipPart).name}`;
		case 'bought':
			// a crew card may also be a free bonus, so only a ship part says its price
			if (e.crew !== null) return `${who(e.seat, 'hired')} ${RULES.crew[e.crew].name}`;
			if (e.shipPart === null) return null;
			return `${who(e.seat, 'bought')} ${shipPartDef(e.shipPart).name} for ${shipPartDef(e.shipPart).cost} Credits`;
		case 'used':
			return `${who(e.seat, 'used')} ${RULES.shipParts.find((m) => m.ability === e.shipPart)?.name ?? 'a ship part'}`;
		case 'drew':
			return `${who(e.seat, 'drew')} ${e.count} card${e.count === 1 ? '' : 's'}`;
		case 'floor':
			return who(e.seat, 'has the floor', 'have the floor');
		case 'firstMissionLeader':
			return `${who(e.seat, 'rolled')} the least hazard and ${e.seat === me ? 'start' : 'starts'}`;
		case 'claimed':
			return `${who(e.seat, 'claimed')} ${RULES.objectives[e.objective].name}`;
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
