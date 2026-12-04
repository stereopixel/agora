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
		{ label: 'Renown', value: `${p.renown}` },
		{ label: 'Scrip', value: `${p.scrip}` },
		{
			label: 'Net worth',
			value: `${p.netWorth}`,
			help: 'Scrip plus what the modules and crew cost: it breaks ties at the end.'
		},
		{ label: 'Hand', value: `${p.hand} of ${p.handLimit}` },
		{ label: 'Draw pile', value: `${p.draw}` },
		{ label: 'Discards', value: `${p.discard.length}` },
		{ label: 'Ambitions held', value: `${p.ambitions}, face down` }
	];
	const work = run?.work.find((w) => w.seat === seat);
	if (work)
		rows.push({
			label: 'This job',
			value: `${work.actions} ${work.actions === 1 ? 'Action' : 'Actions'}, ${Math.max(0, work.peril - work.blocks)} peril unblocked`
		});
	if (run && seat === pub.captain && (run.oweScrip || run.oweRenown)) {
		const owed = [
			run.oweRenown ? `${run.oweRenown} Renown` : '',
			run.oweScrip ? `${run.oweScrip} Scrip` : ''
		];
		rows.push({
			label: 'Owed to hired hands',
			value: owed.filter(Boolean).join(', '),
			help: 'Taken from the Captain’s share when the job pays; nothing if it fails.'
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
