<!--
	A Dustreach table for one seat: the continent, the time track, your mat with its prompt and
	actions, the others' mats beside it (wide) or as a strip. A move is *drafted* (tap an action,
	then the board) and sent with one confirm. Everything shown comes from the engine snapshot.
-->
<script lang="ts">
	import { MediaQuery } from 'svelte/reactivity';
	import type { TableProps } from '../registry.js';
	import ActionBar, { type ActionItem } from '#lib/design/ActionBar.svelte';
	import Prompt from '#lib/design/Prompt.svelte';
	import PromptAction from '#lib/design/PromptAction.svelte';
	import StagedActions from '#lib/design/StagedActions.svelte';
	import PlayerMat from '#lib/design/table/PlayerMat.svelte';
	import OpponentMat from '#lib/design/table/OpponentMat.svelte';
	import GameShell from '#lib/screens/GameShell.svelte';
	import { useSounds } from '#lib/games/sounds.svelte.js';
	import { sfx } from '#lib/audio/browser.svelte.js';
	import { eventCues, endCue } from './sounds.js';
	import { sideMat } from '#lib/design/table/placement.svelte.js';
	import Stage from '#lib/design/table/Stage.svelte';
	import { News } from '../news.svelte.js';
	import { newsBetween } from './table.logic.js';
	import { urgency } from '../urgency.js';
	import { prefs } from '#lib/prefs.svelte.js';
	import { untrack } from 'svelte';
	import Results from '#lib/screens/Results.svelte';
	import PlayersPanel from '../PlayersPanel.svelte';
	import StallNotice from '../StallNotice.svelte';
	import { GameTable } from '../table.svelte.js';
	import { list, turn, wait, work, type Status } from '../watch.svelte.js';
	import type { Action, PrivateView, PublicView } from '#lib/engine/dustreach.js';
	import Board from './Board.svelte';
	import TimeTrack from './TimeTrack.svelte';
	import Holdings from './Holdings.svelte';
	import Reference from './Reference.svelte';
	import HowToPlay from './HowToPlay.svelte';
	import { matFor } from './mat.js';
	import { CELLS, GOOD, RULES, UNIT, tileInfo } from './data.js';

	let {
		rs,
		act,
		leave,
		voteStall,
		voteKick,
		home = '/',
		again = null,
		practice = false,
		skins
	}: TableProps<Action> = $props();
	const watch = new GameTable<PublicView, PrivateView, Action>(() => ({
		rs,
		act,
		leave,
		voteStall,
		voteKick,
		skins
	}));
	const { name, isBot, online, avatar } = watch;

	const snap = $derived(rs.snapshot);
	const pub = $derived(watch.pub);
	const legal = $derived(watch.legal);
	const me = $derived(snap?.me ?? rs.seat ?? 0);
	const wide = new MediaQuery('(min-width: 1024px)');
	const myTurn = $derived(legal.length > 0 && !rs.busy);
	const inCombat = $derived(pub?.combat?.seat === me && myTurn);
	const mats = $derived(pub ? pub.players.map((_, s) => matFor(pub, s)) : []);
	const others = $derived(pub ? pub.players.map((_, s) => s).filter((s) => s !== me) : []);
	const mine = $derived(pub?.players[me]);

	// ---- drafting a move ---------------------------------------------------------------------

	type Kind = 'rail0' | 'rail1' | 'mine' | 'farm' | 'attack';
	let mode = $state<Kind | null>(null);
	let draft = $state<Action | null>(null);
	/** The forces that can attack the tapped hex, until one is picked (R9.1). */
	let forces = $state<Extract<Action, { type: 'attack' }>[]>([]);
	/** An attack's force in words, with its time cost (R9.2). */
	function forceLabel(a: Extract<Action, { type: 'attack' }>): string {
		const parts = a.force.flatMap((n, u) => (n > 0 ? [`${n} ${RULES.units[u].name}`] : []));
		const kinds = [UNIT.infantry, UNIT.car, UNIT.artillery].filter((u) => a.force[u] > 0).length;
		return `${parts.join(' + ')} · ${Math.max(1, kinds)} TP`;
	}

	function ofType<T extends Action['type']>(t: T) {
		return legal.filter((a): a is Extract<Action, { type: T }> => a.type === t);
	}
	const rails = (slot: number) => ofType('rail').filter((a) => a.slot === slot);
	const farmStart = (h: number) =>
		ofType('farm').find((a) => a.farms.length === 1 && a.farms[0].hex === h);

	function clear() {
		mode = null;
		draft = null;
		forces = [];
	}
	$effect(() => {
		const turn = myTurn;
		const guarding = pub?.guards[0]?.[0] === me;
		untrack(() => {
			if (!turn) clear();
			else if (guarding && mode === null) mode = 'attack'; // R7.4
		});
	});

	const targets = $derived.by((): Set<number> => {
		if (!pub) return new Set();
		if (pub.phase === 'ports') return new Set(ofType('placePort').map((a) => a.hex));
		const t = new Set<number>();
		if (mode === 'rail0' || mode === 'rail1') {
			const slot = mode === 'rail0' ? 0 : 1;
			for (const a of rails(slot)) {
				if (draft?.type !== 'rail') t.add(a.tracks[0][1]);
				else if (a.tracks.length === 2 && a.tracks[0][1] === draft.tracks[0][1])
					t.add(a.tracks[1][1]);
			}
		} else if (mode === 'mine') {
			for (const a of ofType('mine')) t.add(a.hex);
		} else if (mode === 'farm') {
			for (const a of ofType('farm')) if (a.farms.length === 1) t.add(a.farms[0].hex);
		} else if (mode === 'attack') {
			for (const a of ofType('attack')) t.add(a.hex);
		}
		return t;
	});

	function tap(h: number) {
		if (!pub) return;
		if (pub.phase === 'ports') {
			draft = ofType('placePort').find((a) => a.hex === h) ?? null;
			return;
		}
		if (mode === 'rail0' || mode === 'rail1') {
			const slot = mode === 'rail0' ? 0 : 1;
			const all = rails(slot);
			const d = draft;
			if (d?.type === 'rail') {
				const two = all.find(
					(a) => a.tracks.length === 2 && a.tracks[0][1] === d.tracks[0][1] && a.tracks[1][1] === h
				);
				if (two) draft = two;
			} else draft = all.find((a) => a.tracks.length === 1 && a.tracks[0][1] === h) ?? null;
		} else if (mode === 'mine') draft = ofType('mine').find((a) => a.hex === h) ?? null;
		else if (mode === 'farm') {
			const f = farmStart(h);
			if (!f) return;
			const have = draft?.type === 'farm' ? draft.farms : [];
			if (have.some((x) => x.kind === f.farms[0].kind)) return;
			const next = [...have, f.farms[0]];
			const full = ofType('farm').some(
				(a) =>
					a.farms.length === next.length &&
					next.every((n) => a.farms.some((x) => x.hex === n.hex && x.kind === n.kind))
			);
			draft = full || next.length === 1 ? { type: 'farm', farms: next } : draft;
		} else if (mode === 'attack') {
			// R9.1: several forces may reach it; one is drafted at once, else the player picks
			forces = ofType('attack').filter((a) => a.hex === h);
			draft = forces.length === 1 ? forces[0] : null;
		}
	}

	async function send(a: Action) {
		clear();
		await watch.play(a);
	}

	const ghost = $derived<[number, number][]>(draft?.type === 'rail' ? draft.tracks : []);

	// ---- the actions -------------------------------------------------------------------------

	const hq = $derived(mine ? RULES.cubes - mine.boxes.reduce((a, b) => a + b, 0) : 0);
	/** Why a tile is blocked, in words (R4.1 cube, R4.2 repeat fee, then the action's own need). */
	function why(
		kind: string,
		has: boolean,
		box = -1,
		need = 'Not possible right now'
	): string | null {
		if (rs.busy) return 'Wait for the table';
		if (!myTurn) return 'Not your turn yet';
		if (kind !== 'retrieve' && hq === 0) return 'No cubes in HQ: retrieve them';
		const fee = box >= 0 ? (mine?.boxes[box] ?? 0) : 0;
		if (fee > 0 && (mine?.stock[GOOD.gold] ?? 0) < fee) return `Repeat fee: ${fee} gold`;
		return has ? null : need;
	}
	/** The gold a box charges for another use (R4.2), for a tile's cost line. */
	const fee = (box: number) => ((mine?.boxes[box] ?? 0) > 0 ? ` + ${mine?.boxes[box]} gold` : '');
	const short = (n: string) => n.split(' ')[0] + ' ' + n.split(' ').slice(-1);
	let chooser = $state<{ card: number; options: Extract<Action, { type: 'play' }>[] } | null>(null);
	$effect(() => {
		if (!myTurn) chooser = null;
	});
	/** A one-use card's variant in words (R7.2). */
	function variant(a: Extract<Action, { type: 'play' }>): string {
		const t = a.targets;
		const c = RULES.personalities[a.card].name;
		if (!t.length) return short(c);
		switch (a.card) {
			case 6:
				return RULES.units[t[0]]?.name ?? 'unit'; // Captain: a unit
			case 21:
				return short(RULES.personalities[pub?.display[t[0]] ?? 0].name); // choose a display card
			case 11:
			case 23:
				return `hex ${t[0] + 1}`;
			default:
				return `${short(c)}: ${t.join(', ')}`;
		}
	}
	/** All the gold a purchase takes now: the units, and the box's repeat fee (R4.2). */
	const unitCost = (u: number, count: number) =>
		`${RULES.units[u].gold * count + (mine?.boxes[3] ?? 0)} gold`;

	/** A choice as a tile on your mat. */
	const choice = (id: string, label: string, onclick: () => void): ActionItem => ({
		id,
		label,
		icon: 'spark',
		why: rs.busy ? 'Wait for the table' : null,
		onclick
	});
	/** The one fight move the prompt offers: the only main one there is. */
	const lead = $derived.by(() => {
		const mains = fight.filter((f) => f.main);
		return mains.length === 1 ? mains[0] : null;
	});
	/** Choices too many for the prompt: a card to keep, a fight's other moves, a card's targets. */
	const choices = $derived.by((): ActionItem[] | null => {
		if (!pub || !myTurn) return null;
		if (pub.look?.seat === me) {
			const cards = pub.look.cards;
			return legal.flatMap((a, i) => {
				if (a.type !== 'keep') return [];
				const kept = short(RULES.personalities[cards[a.keep]].name);
				const swap =
					a.swap === null
						? ''
						: `, swap for ${short(RULES.personalities[pub.display[a.swap]].name)}`;
				return [choice(`keep${i}`, `Keep ${kept}${swap}`, () => send(a))];
			});
		}
		if (inCombat)
			return fight.filter((f) => f !== lead).map((f) => choice(f.label, f.label, () => send(f.a)));
		if (chooser && !draft)
			return [
				...chooser.options.map((a, i) =>
					choice(`var${i}`, variant(a), () => ((draft = a), (chooser = null)))
				),
				choice('back', 'Back', () => (chooser = null))
			];
		return null;
	});

	const items = $derived.by((): ActionItem[] => {
		if (choices) return choices;
		if (!pub || !mine || pub.phase !== 'playing' || pub.combat) return [];
		const out: ActionItem[] = [];
		const mode$ = (
			id: Kind,
			label: string,
			cost: string,
			has: boolean,
			box: number,
			need: string
		) =>
			out.push({
				id,
				label,
				cost: cost + fee(box),
				icon: 'play',
				why: why(id, has, box, need),
				on: mode === id,
				onclick: () => {
					draft = null;
					mode = mode === id ? null : id;
				}
			});
		const noGoods = mine.stock[GOOD.coal] < 1 || mine.stock[GOOD.iron] < 1;
		const noRail = noGoods ? 'Needs 1 coal and 1 iron' : 'No hex to build toward';
		mode$('rail0', 'Railway A', '2 TP · 1 coal, 1 iron', rails(0).length > 0, 0, noRail);
		mode$('rail1', 'Railway B', '2–3 TP · coal, iron', rails(1).length > 0, 1, noRail);
		mode$('mine', 'Mine', '2 TP', ofType('mine').length > 0, 2, 'No connected hex with goods');
		mode$(
			'farm',
			'Farm',
			'1 TP each',
			ofType('farm').length > 0,
			4,
			'No connected hex fits a farm'
		);
		mode$(
			'attack',
			'Attack',
			'1+ TP',
			ofType('attack').length > 0,
			7,
			'No Sleeper in reach, or no units'
		);
		for (const [u, count] of [
			[UNIT.infantry, 2],
			[UNIT.infantry, 1],
			[UNIT.car, 1],
			[UNIT.artillery, 1],
			[UNIT.train, 1],
			[UNIT.airship, 1]
		] as const) {
			const a = ofType('buy').find((x) => x.unit === u && x.count === count);
			out.push({
				id: `buy${u}x${count}`,
				label: count === 2 ? 'Infantry ×2' : RULES.units[u].name,
				cost: `${unitCost(u, count)} · 1 TP`,
				icon: 'shield',
				why: why('buy', !!a, 3, `Needs ${RULES.units[u].gold * count} gold, or none left`),
				onclick: () => (a ? ((mode = null), (draft = a)) : undefined)
			});
		}
		for (const [i, c] of pub.display.entries()) {
			const a = ofType('recruit').find((x) => x.pick === i);
			out.push({
				id: `rec${i}`,
				label:
					RULES.personalities[c].name.split(' ')[0] +
					' ' +
					RULES.personalities[c].name.split(' ').slice(-1),
				cost: '2 TP' + fee(5),
				icon: 'users',
				why: why('recruit', !!a, 5),
				onclick: () => a && ((mode = null), (draft = a))
			});
		}
		const draw = ofType('recruit').find((x) => x.pick === null);
		out.push({
			id: 'draw',
			label: 'Draw help',
			cost: '1 gold · 2 TP' + fee(5),
			icon: 'users',
			why: why('recruit', !!draw, 5, 'Needs 1 gold'),
			onclick: () => draw && ((mode = null), (draft = draw))
		});
		for (const [exp, good, label] of [
			[false, GOOD.coal, 'Buy coal'],
			[false, GOOD.iron, 'Buy iron'],
			[true, GOOD.coal, 'Sell coal'],
			[true, GOOD.iron, 'Sell iron']
		] as const) {
			const a = ofType('trade').find(
				(x) => x.steps.length === 1 && x.steps[0].export === exp && x.steps[0].good === good
			);
			out.push({
				id: `tr${exp}${good}`,
				label,
				cost: (exp ? '+1 gold · 1 TP' : '1 TP') + fee(6),
				icon: 'swap',
				why: why('trade', !!a, 6, exp ? 'None to sell' : 'Supply is empty'),
				onclick: () => a && ((mode = null), (draft = a))
			});
		}
		for (const c of mine.cards) {
			const p = RULES.personalities[c];
			const variants = ofType('play').filter((x) => x.card === c);
			if (p.kind === 'oneUse')
				out.push({
					id: `card${c}`,
					label: short(p.name),
					note: p.text.slice(0, 40),
					icon: 'spark',
					why: why('play', variants.length > 0),
					on: variants.length > 1 && chooser?.card === c,
					onclick: () => {
						mode = null;
						if (variants.length === 1) draft = variants[0];
						else if (variants.length) chooser = { card: c, options: variants };
					}
				});
		}
		if (pub.seats === 1) {
			const refresh = ofType('refresh')[0];
			out.push({
				id: 'refresh',
				label: 'Refresh help',
				cost: '1 gold · free',
				icon: 'refresh',
				why: why('refresh', !!refresh),
				onclick: () => refresh && ((mode = null), (draft = refresh))
			});
		}
		const ret = ofType('retrieve')[0];
		out.push({
			id: 'retrieve',
			label: 'Retrieve cubes',
			cost: hq === 0 ? '2 TP' : '1 TP',
			icon: 'refresh',
			why: why('retrieve', !!ret),
			onclick: () => ret && ((mode = null), (draft = ret))
		});
		return out.map((i) => ({ ...i, short: i.why ?? undefined }));
	});

	// ---- what to say -------------------------------------------------------------------------

	const waitingNames = $derived(watch.waiting.map(name));
	/** What can be done mid-fight, from the legal moves (R10). */
	const fight = $derived.by(() => {
		if (!inCombat || !pub?.combat) return [];
		const out: { label: string; a: Action; main?: boolean }[] = [];
		const seen = new Set<string>();
		const add = (label: string, a: Action, main = false) => {
			if (!seen.has(label)) (out.push({ label, a, main }), seen.add(label));
		};
		const tiles = pub.hexes[pub.combat.hex].tiles.length;
		for (const a of legal) {
			if (a.type === 'continue') add('Draw card', a, true);
			else if (a.type === 'resolve') add('Count the card', a, true);
			else if (a.type === 'assign') add(`Cube → ${RULES.units[a.unit].name}`, a, true);
			else if (a.type === 'withdrawAir') add('Airships out', a);
			else if (a.type === 'withdrawGround') add('Others out', a);
			else if (a.type === 'withdraw') add('Withdraw all', a);
			else if (a.type === 'use') {
				const p = short(RULES.personalities[a.card].name);
				const withUnit =
					a.unit !== null
						? a.card === 8
							? ['Airships out', 'Others out', 'All out'][a.unit]
							: RULES.units[a.unit]?.name
						: '';
				add(
					`${p}${withUnit ? ` · ${withUnit}` : ''}${a.target !== null && tiles > 1 ? ` → ${a.target + 1}` : ''}`,
					a
				);
			}
		}
		return out;
	});
	const draftLabel = $derived.by(() => {
		if (!draft) return '';
		switch (draft.type) {
			case 'placePort':
				return 'Place Port here';
			case 'rail':
				return `Build ${draft.tracks.length} track${draft.tracks.length > 1 ? 's' : ''}`;
			case 'mine':
				return `Mine ${RULES.goods[draft.good].toLowerCase()}`;
			case 'farm':
				return `Plant ${draft.farms.length} farm${draft.farms.length > 1 ? 's' : ''}`;
			case 'attack':
				return 'Attack';
			case 'buy':
				return `Buy ${RULES.units[draft.unit].name}${draft.count > 1 ? ` ×${draft.count}` : ''}`;
			case 'recruit':
				return 'Recruit';
			case 'trade':
				return draft.steps[0].export ? 'Sell' : 'Buy';
			case 'play':
				return `Play ${short(RULES.personalities[draft.card].name)}`;
			case 'refresh':
				return 'Refresh the display';
			default:
				return 'Do it';
		}
	});

	const status = $derived.by((): Status => {
		const shared = watch.activityStatus(!!pub, {
			setup: 'Setting up',
			shuffling: 'Setting up',
			revealing: 'Drawing',
			drawing: 'Drawing from the table'
		});
		if (shared || !pub) return shared ?? work('Setting up the table');
		if (pub.phase === 'over') return wait('Game over');
		if (pub.look?.seat === me && myTurn) return turn('Keep one card');
		if (pub.guards[0]?.[0] === me && myTurn) return turn('Defend your farm?');
		if (inCombat)
			return turn(pub.combat!.owed ? 'Place the damage' : `Fight, step ${pub.combat!.steps + 1}`);
		if (myTurn) {
			if (pub.phase === 'ports') return turn('Place your Port');
			if (draft) return turn(`${draftLabel}: confirm`);
			return turn('Your move');
		}
		return wait(waitingNames.length ? `${list(waitingNames)} to act` : '…');
	});
	const hint = $derived.by(() => {
		if (!pub || rs.busy) return '';
		if (pub.phase === 'ports') return 'Tap a ringed flats hex, away from other Ports.';
		if (pub.look?.seat === me && myTurn)
			return 'Keep one; the other goes back on top. You may swap it for a display card.';
		if (pub.guards[0]?.[0] === me && myTurn)
			return 'Tap the farm to attack before it is blighted, or let it go.';
		if (inCombat) {
			const c = pub.combat!;
			if (c.owed)
				return `Put ${c.owed} damage ${c.owed > 1 ? 'cubes' : 'cube'} on your units (never an Airship).`;
			return `Sanity ${c.sanity}.${c.last ? ` Last card: ${c.last.cubes} cubes, ${c.last.sanity} sanity lost.` : ' Draw the first card or withdraw.'}`;
		}
		if (myTurn && mode === 'attack' && forces.length > 1 && !draft)
			return 'Pick the force to send.';
		if (myTurn && mode) return 'Tap a ringed hex on the board, then confirm.';
		if (myTurn) return 'The disc furthest back acts. Pick an action below.';
		return 'Cheap actions let you act again sooner.';
	});
	const sideMode = $derived(sideMat.current);
	/** If you keep updates: what changed hands, queued until you've read it. */
	const news = new News();
	let newsWas: PublicView | null = null;
	$effect(() => {
		const p = pub;
		if (!p) return;
		untrack(() => {
			if (newsWas && p.seq < newsWas.seq) {
				news.clear();
				newsWas = null;
			}
			if (prefs.keepNews)
				for (const n of newsBetween(newsWas, p, { me, who: name, text: eventText })) news.add(n);
			newsWas = p;
		});
	});
	$effect(() => {
		if (!prefs.keepNews) untrack(() => news.clear());
	});

	/** Your own turn with nothing forced on you or waiting to be confirmed. */
	const openTurn = $derived(
		pub?.phase === 'playing' && !draft && !inCombat && !pub.look && pub.guards[0]?.[0] !== me
	);
	/** Sounds from the public events (the shared `ui` pack), your turn's chime and the end. */
	useSounds({
		packs: [],
		myTurn: () => myTurn,
		view: () => pub ?? null,
		map: (events) => eventCues(events, me, pub?.players.length ?? 1)
	});
	let ended = false;
	$effect(() => {
		const done = !!pub?.outcome && !!pub.ending;
		if (done && !ended)
			sfx().play(endCue(pub!.outcome!.find((p) => p.seat === me)?.rank, pub!.ending!.sleepersWin));
		ended = done;
	});
	const ending = $derived.by(() => {
		const o = pub?.ending;
		const e = watch.ending(pub?.outcome ?? [], 'tampered with the table');
		if (!e || !o) return e;
		return o.sleepersWin
			? {
					...e,
					headline: 'The Sleepers win',
					message:
						o.portLost !== null ? `${name(o.portLost)}'s Port fell.` : `They scored ${o.sleepers}.`,
					tone: 'alert' as const
				}
			: e;
	});
	const eventText = (e: PublicView['events'][number]) => {
		switch (e.type) {
			case 'activated':
				return `The Sleepers stir (${e.space})${e.revelation !== null ? `: ${RULES.revelations[RULES.revelationCards[e.revelation]][0]}` : ''}`;
			case 'moved':
				return `A ${RULES.kinds[tileInfo(e.face).kind]} moved to hex ${e.to + 1}`;
			case 'blighted':
				return `Farm on hex ${e.hex + 1} blighted`;
			case 'flipped':
				return `Hex ${e.hex + 1}: ${tileInfo(e.face).name}`;
			case 'claimed':
				return `${name(e.seat)} slew a ${tileInfo(e.face).name} (+${e.vp})`;
			case 'portLost':
				return `${name(e.seat)}'s Port fell`;
		}
	};
</script>

{#snippet panel(id: string)}
	{#if id === 'players'}
		<PlayersPanel {watch} seats={pub?.players.map((_, s) => s) ?? [0]} />
	{:else if pub?.events.length}
		<ol class="space-y-0.5 text-sm">
			{#each [...pub.events].reverse() as e, i (i)}
				<li class="rounded-lg px-2 py-1.5 odd:bg-surface-2">{eventText(e)}</li>
			{/each}
		</ol>
	{:else}
		<p class="text-sm text-ink-soft">What the Sleepers do shows up here.</p>
	{/if}
{/snippet}
{#snippet notice()}<StallNotice {watch} />{/snippet}
{#snippet aid()}<Reference />{/snippet}
{#snippet rules()}<HowToPlay />{/snippet}
{#snippet action()}
	{#if inCombat}
		{#if lead}
			<PromptAction label={lead.label} disabled={rs.busy} onclick={() => lead && send(lead.a)} />
		{/if}
	{:else if pub?.guards[0]?.[0] === me && myTurn && !draft}
		<button
			class="btn-quiet h-11 px-3"
			disabled={rs.busy}
			onclick={() => send({ type: 'decline' })}
		>
			Let it go
		</button>
	{:else if draft}
		<StagedActions
			label={draftLabel}
			disabled={rs.busy}
			onconfirm={() => draft && send(draft)}
			onundo={clear}
			undo="cancel"
		/>
	{/if}
{/snippet}
{#snippet side()}
	{#each others as s (s)}
		<OpponentMat
			mat={mats[s]}
			name={name(s)}
			avatar={avatar(s)}
			bot={isBot(s)}
			online={isBot(s) || online(s)}
			turn={watch.waiting.includes(s)}
			over={pub?.phase === 'over'}
		/>
	{/each}
{/snippet}

{#snippet goods()}
	{#if mine}<Holdings me={mine} farms={0} part="goods" />{/if}
{/snippet}
{#snippet holdings()}
	{#if mine}<Holdings
			me={mine}
			farms={pub?.hexes.filter((h) => h.farm?.seat === me && !h.farm.blighted).length ?? 0}
			part="rest"
		/>{/if}
{/snippet}
{#snippet whatNow(stacked: boolean)}
	<Prompt
		headline={status.text}
		{hint}
		tone={status.tone}
		seats={status.tone === 'wait' ? watch.waiting : []}
		{stacked}
		big
		urgency={urgency({ tone: status.tone, busy: rs.busy, open: !!openTurn })}
		{action}
		notice={watch.notice ? notice : undefined}
	/>
{/snippet}
{#snippet inMat()}{@render whatNow(false)}{/snippet}
{#snippet underBoard()}{@render whatNow(false)}{/snippet}
{#snippet day()}
	{#if pub}<TimeTrack {pub} {name} {me} />{/if}
{/snippet}
{#snippet myMat(placement: 'bottom' | 'side')}
	<PlayerMat
		{placement}
		mat={placement === 'side' && mats[me] ? { ...mats[me], stats: [] } : (mats[me] ?? null)}
		name={name(me)}
		avatar={avatar(me)}
		hand={placement === 'side' ? goods : undefined}
		aside={placement === 'side' ? holdings : undefined}
		prompt={placement === 'bottom' ? inMat : undefined}
	>
		{#snippet actions()}
			<ActionBar {items} {costView} label="What you can do" grid={placement === 'side'} dense />
		{/snippet}
	</PlayerMat>
{/snippet}
{#snippet costView(c: unknown)}<span class="text-xs tabular-nums">{c}</span>{/snippet}
{#snippet matSide()}
	{@render myMat('side')}
{/snippet}

<GameShell
	title="Dustreach"
	subtitle={practice ? 'Practice' : rs.code}
	code={!practice}
	panels={[
		{ id: 'log', label: 'Log', icon: 'list' },
		{ id: 'players', label: 'Players', icon: 'users' }
	]}
	{panel}
	{aid}
	{rules}
	{side}
	mine={sideMode ? matSide : undefined}
	mineClass="w-[22rem] 2xl:w-[24rem]"
	railClass={sideMode ? 'w-72 2xl:w-80' : 'w-96 xl:w-[26rem]'}
	onLeave={leave}
	{practice}
	over={watch.over}
	{home}
>
	<div class="flex min-h-0 flex-1 flex-col">
		{#if !wide.current && pub && others.length}
			<ul class="flex gap-2 overflow-x-auto px-2 pt-2 text-ink" aria-label="The other players">
				{#each others as s (s)}
					<li>
						<OpponentMat
							variant="mini"
							mat={mats[s]}
							name={name(s)}
							avatar={avatar(s)}
							bot={isBot(s)}
							online={isBot(s) || online(s)}
						/>
					</li>
				{/each}
			</ul>
		{/if}
		<!-- the whole stage is wasteland: the continent is fitted clear of what floats on it -->
		<Stage
			class="dr-stage"
			{news}
			status={pub ? day : undefined}
			statusWidth="56rem"
			prompt={sideMode ? underBoard : undefined}
		>
			{#snippet children(room)}
				{#if pub}
					<Board {pub} {targets} {ghost} {me} sea={room} ontap={myTurn ? tap : undefined} />
				{/if}
			{/snippet}
		</Stage>
		{#if !sideMode}{@render myMat('bottom')}{/if}
	</div>
	{#if ending}
		<Results
			headline={ending.headline}
			message={ending.message}
			tone={ending.tone}
			standings={ending.standings}
			rule="Beat the Sleepers"
			{home}
			{again}
		/>
	{/if}
</GameShell>

<style>
	:global(.dr-stage) {
		background: var(--dr-waste);
		color: var(--ink);
	}
</style>
