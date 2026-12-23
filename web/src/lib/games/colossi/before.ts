/** For the design page and tests: the table as it stood just before its last pick, so its story plays. Pure. */
import type { PublicView } from '#lib/engine/colossi.js';

export function beforeLastPick(now: PublicView): PublicView {
	const at = now.events.findLastIndex((e) => e.type === 'picks');
	const last = now.events[at];
	if (last?.type !== 'picks') return now;
	const ages = now.events.slice(at).flatMap((e) => (e.type === 'war' ? [e.age] : []));
	return {
		...now,
		phase: 'pick',
		age: last.age,
		pick: last.pick - 1,
		events: now.events.slice(0, at),
		history: now.history.slice(0, -1),
		finals: [],
		outcome: null,
		cities: now.cities.map((c, seat) => {
			const p = last.plays.find((x) => x.seat === seat)!;
			const built = p.deed.type === 'built' ? p.deed.building : null;
			return {
				...c,
				built: c.built.filter((id) => id !== built),
				stages: c.stages - (p.deed.type === 'raised' ? 1 : 0),
				coins: c.coins - p.gained - p.earned + p.fee + p.pay.left + p.pay.right,
				conflicts: c.conflicts.filter((x) => !ages.includes(x.age))
			};
		})
	};
}
