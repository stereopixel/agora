/** Everything public about one ship, for its sheet. Pure; nothing here reads a private view. */
import type { PublicView } from '#lib/engine/driftwake.js';
import { KINDS, KIND_NAME } from './data.js';

export interface ShipRow {
	label: string;
	value: string;
	help?: string;
}

export function shipFacts(pub: PublicView, seat: number) {
	const p = pub.players[seat];
	const run = pub.run;
	const rows: ShipRow[] = [
		{ label: 'Prestige', value: `${p.prestige}` },
		{ label: 'Credits', value: `${p.credits}` },
		{
			label: 'Net worth',
			value: `${p.netWorth}`,
			help: 'Credits plus what the ship parts and crew cost: it breaks ties at the end.'
		},
		{ label: 'Hand', value: `${p.hand} of ${p.handLimit}` },
		{ label: 'Draw pile', value: `${p.draw}` },
		{ label: 'Discards', value: `${p.discard.length}` },
		{ label: 'Objectives held', value: `${p.objectives}, face down` }
	];
	const work = run?.work.find((w) => w.seat === seat);
	if (work)
		rows.push({
			label: 'This contract',
			value: `${work.actions} ${work.actions === 1 ? 'Action' : 'Actions'}, ${Math.max(0, work.hazard - work.blocks)} hazard unblocked`
		});
	if (run && seat === pub.missionLeader && (run.oweCredits || run.owePrestige)) {
		const owed = [
			run.owePrestige ? `${run.owePrestige} Prestige` : '',
			run.oweCredits ? `${run.oweCredits} Credits` : ''
		];
		rows.push({
			label: 'Owed to hired hands',
			value: owed.filter(Boolean).join(', '),
			help: 'Taken from the Mission Leader’s share when the contract pays; nothing if it fails.'
		});
	}
	const deck: { face: number | null; name: string; n: number }[] = KINDS.map((k, face) => ({
		face,
		name: KIND_NAME[k],
		n: p.kinds[face]
	})).filter((x) => x.n > 0);
	if (p.crew.length) deck.push({ face: null, name: 'Crew', n: p.crew.length });
	return { rows, deck };
}
