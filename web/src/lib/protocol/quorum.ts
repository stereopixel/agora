/**
 * Who has to be there for the log to grow. A table can split (a network, a sleeping laptop), and
 * two halves that both played on could never be put together again: every signed message names the
 * log its author saw. So an entry only counts once more than half of the table's people hold it,
 * and only one side of any split has more than half.
 *
 * Every person counts 2, the lowest-numbered one 3: at an even split that side goes on (it is the
 * table's first host, unless they left their seat to a bot). Any two sets with more than half share
 * someone, which is what the argument in `host.ts` needs. Who counts is read from the log itself, so
 * everyone who holds the same log agrees on it: someone's leaving is still logged by the people
 * from before it, and a new host that hasn't heard of it yet needs more than half of those.
 */
import type { Snapshot } from '#lib/engine/index.js';
import type { PlayerInfo } from './messages.js';

/** The seats people play: no bots, nobody whose seat a bot took over or who was voted off. */
export function peopleOf(
	players: readonly (PlayerInfo | null)[],
	snap: Pick<Snapshot, 'handedOver' | 'kicked'> | null
): number[] {
	return players
		.filter((p): p is PlayerInfo => !!p && !p.bot)
		.map((p) => p.seat)
		.filter((s) => !snap?.handedOver.includes(s) && !snap?.kicked.includes(s))
		.sort((a, b) => a - b);
}

/** Do the seats in `present` make up more than half of `people`? */
export function hasQuorum(people: readonly number[], present: Iterable<number>): boolean {
	const here = new Set(present);
	const first = Math.min(...people);
	const weight = (s: number) => (s === first ? 3 : 2);
	let all = 0;
	let got = 0;
	for (const s of people) {
		all += weight(s);
		if (here.has(s)) got += weight(s);
	}
	return people.length === 0 || got * 2 > all;
}
