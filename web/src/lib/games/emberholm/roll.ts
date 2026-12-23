/** The dice as the table shows them: whose roll, what the event die opened, and it all in words. */
import { TRACK_NAMES, eventFace, gateLevel } from '#lib/engine/ashfleet.js';
import type { PublicView } from '#lib/engine/emberholm.js';

/** A2.2: the gate the event die opened, and the level that draws from it at this red die. */
export function gateOf(pub: PublicView | null) {
	const event = pub?.ashfleet?.event;
	if (!pub?.dice || event == null) return null;
	const f = eventFace(event);
	return f.ship ? null : { track: f.track, level: gateLevel(pub.dice[1]) };
}

/** Which roll the dice show (a second turn shows its lead's), so a new one can shake. */
export const rollKeyOf = (pub: PublicView | null) =>
	pub?.dice ? (pub.lead != null ? pub.turn - 1 : pub.turn) : null;

export function rollLabel(pub: PublicView | null): string {
	const dice = pub?.dice;
	if (!dice) return '';
	if (!pub.ashfleet) return `Rolled ${dice[0]} and ${dice[1]}`;
	const gate = gateOf(pub);
	const event =
		pub.ashfleet.event == null
			? ''
			: gate
				? `, and the ${TRACK_NAMES[gate.track]} gate: level ${gate.level} or more draws`
				: ', and a ship';
	return `Rolled yellow ${dice[0]} and red ${dice[1]}${event}`;
}
