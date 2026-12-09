/**
 * Which effects play for what just happened in the woods (docs/fx.md). Pure: a beat gives its
 * effects as it starts (`fxFor`); what has no beat (a building placed, points scored, pieces lost
 * outside a battle, a bomb) plays as it arrives (`fxOfEvents`). Every one is decoration: the beat
 * card and the log say what happened.
 */
import type { Event } from '#lib/engine/briarwood.js';
import type { FxCall } from '#lib/fx/fx.js';
import { MATERIALS } from '#lib/fx/palettes.js';
import type { Beat } from './beats.js';

export const gladeAt = (glade: number) => `[data-fx-glade="${glade}"]`;
export const seatAt = (seat: number) => `[data-mat-seat="${seat}"]`;

/** Effects on a seat's panel draw at one CSS pixel per art pixel: small enough to stay on the panel. */
const PANEL_PX = 1;
/** At most this many hit sparks for one battle. */
const SPARKS = 4;
const STAGGER = 160;

/** The effects for a beat, timed from its start. `battleGlade` is where a battle is being fought. */
export function fxFor(beat: Beat, battleGlade: number | null = null): FxCall[] {
	switch (beat.kind) {
		case 'battle': {
			if (beat.glade === null) return [];
			const at = gladeAt(beat.glade);
			// the swipe comes from the attacker's side: the right when it sits after the defender
			const flip =
				beat.attacker !== null && beat.defender !== null && beat.attacker > beat.defender;
			const out: FxCall[] = [{ id: 'claw', at, delay: 150, flip }];
			const lost = beat.losses.reduce(
				(n, l) => n + l.warriors + l.buildings.length + l.tokens.length,
				0
			);
			for (let i = 0; i < Math.min(lost, SPARKS); i++)
				out.push({ id: 'spark', at, delay: 650 + i * STAGGER, flip: i % 2 === 1 });
			if (beat.losses.some((l) => l.warriors)) out.push({ id: 'poof', at, delay: 1300 });
			if (beat.losses.some((l) => l.buildings.length || l.tokens.length))
				out.push({ id: 'thud', at, delay: 1400 });
			return out;
		}
		case 'ambush':
			return battleGlade === null ? [] : [{ id: 'flurry', at: gladeAt(battleGlade), delay: 100 }];
		case 'uprising':
			return [
				{ id: 'thud', at: gladeAt(beat.glade), delay: 100 },
				{ id: 'poof', at: gladeAt(beat.glade), delay: 300, seat: beat.seat }
			];
		case 'explored':
			return [{ id: 'chest', at: gladeAt(beat.glade), delay: 100 }];
		case 'quest':
		case 'crafted':
		case 'dominance':
		case 'coalition':
			return [{ id: 'beam', at: seatAt(beat.seat), delay: 100, seat: beat.seat, px: PANEL_PX }];
		case 'disgraced':
			return [
				{
					id: 'poof',
					at: seatAt(beat.seat),
					delay: 100,
					px: PANEL_PX,
					opts: { palette: MATERIALS.hex }
				}
			];
		case 'regard':
		case 'forfeit':
		case 'turn':
			return [];
	}
}

/** The effects for events that have no beat of their own, played as they arrive. */
export function fxOfEvents(events: Event[]): FxCall[] {
	const battle = events.some((e) => e.type === 'battle' || e.type === 'rolled');
	const out: FxCall[] = [];
	const built = new Set<number>();
	const scored = new Set<number>();
	for (const e of events)
		switch (e.type) {
			case 'placed':
				if ((e.building || e.token) && !built.has(e.glade)) {
					built.add(e.glade);
					out.push({ id: 'landing', at: gladeAt(e.glade) });
				}
				break;
			case 'scored':
				if (e.points > 0 && !scored.has(e.seat)) {
					scored.add(e.seat);
					out.push({ id: 'burst', at: seatAt(e.seat), px: PANEL_PX, delay: 200 });
				}
				break;
			case 'removed':
				// a battle's losses play with its beat
				if (battle) break;
				out.push({
					id: e.buildings.length || e.tokens.length ? 'thud' : 'poof',
					at: gladeAt(e.glade)
				});
				break;
			case 'flipped':
				if (e.plot === 'bomb') out.push({ id: 'blast', at: gladeAt(e.glade) });
				break;
		}
	return out;
}
