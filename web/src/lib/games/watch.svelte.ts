/**
 * What every game table needs to know about the people at it, whatever the game: names, who
 * dropped out and for how long, the vote to end a game someone holds up, and how a stopped game
 * is explained. A table creates one {@link TableWatch} while it initialises.
 */
import { untrack } from 'svelte';
import { toast } from '#lib/design/toast.svelte.js';
import { cue } from './sounds.svelte.js';
import { RuleError } from '#lib/engine/index.js';
import type { PublicProfile } from '#lib/profile/profile.svelte.js';
import type { RoomState } from '#lib/protocol/room.js';

/** Seconds before a missing player is mentioned, and before the game can be ended without them. */
export const AWAY_NOTICE_S = 5;
export const AWAY_END_S = 30;

/** "Ada, Basil and Cleo". */
export function list(names: string[]): string {
	if (names.length <= 1) return names[0] ?? '';
	return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/** What the prompt bar says: your move, someone else's, or the table at work. */
export interface Status {
	text: string;
	tone: 'turn' | 'wait' | 'work';
}
export const turn = (text: string): Status => ({ text, tone: 'turn' });
export const wait = (text: string): Status => ({ text, tone: 'wait' });
export const work = (text: string): Status => ({ text, tone: 'work' });

/** How a game names the runtime's rounds while they run (its phase decides the words). */
export interface ActivityLabels {
	shuffling: string;
	revealing: string;
	drawing: string;
	/** While the first shuffle runs, before the game has a view. */
	setup?: string;
}

export class TableWatch {
	#rs: () => RoomState;
	#voteStall: (seats: number[]) => Promise<void>;
	#voteKick: () => ((seat: number) => Promise<void>) | undefined;
	now = $state(Date.now());
	awaySince = $state<Record<number, number>>({});
	voting = $state(false);
	/** Seats whose table talk this browser hides (signed messages can't be deleted, only hidden). */
	muted = $state<number[]>([]);

	constructor(
		rs: () => RoomState,
		voteStall: (seats: number[]) => Promise<void>,
		/** The table's vote to remove a player, read when used (absent: nobody can be removed). */
		voteKick: () => ((seat: number) => Promise<void>) | undefined = () => undefined
	) {
		this.#rs = rs;
		this.#voteStall = voteStall;
		this.#voteKick = voteKick;
		$effect(() => {
			const t = setInterval(() => (this.now = Date.now()), 1000);
			return () => clearInterval(t);
		});
		$effect(() => {
			const r = this.#rs();
			const live = r.snapshot?.stage.kind === 'playing' && r.phase === 'playing';
			const next: Record<number, number> = {};
			for (const p of r.players) {
				if (!live || p.online || p.seat === this.me) continue;
				next[p.seat] = untrack(() => this.awaySince[p.seat]) ?? Date.now();
			}
			this.awaySince = next;
		});
		let lastMessage: string | null = null;
		$effect(() => {
			const r = this.#rs();
			if (r.message && r.message !== lastMessage && r.phase !== 'closed')
				toast(r.message, 'info', 4000);
			lastMessage = r.message;
		});
	}

	get rs(): RoomState {
		return this.#rs();
	}
	get snap() {
		return this.rs.snapshot;
	}
	get me(): number {
		return this.snap?.me ?? this.rs.seat ?? 0;
	}

	player = (seat: number) => this.rs.players.find((p) => p.seat === seat);
	name = (seat: number) => this.player(seat)?.name ?? `Seat ${seat + 1}`;
	who = (seat: number) => (seat === this.me ? 'You' : this.name(seat));
	/** Their avatar code, from the profile they sent (none for bots). */
	avatar = (seat: number) => (this.isBot(seat) ? null : this.player(seat)?.profile?.avatar || null);
	/** Their public profile for `PlayerCard` (null for bots). */
	publicProfile = (seat: number): PublicProfile | null => {
		if (this.isBot(seat)) return null;
		const p = this.player(seat)?.profile;
		return {
			name: this.name(seat),
			avatar: p?.avatar ?? '',
			title: p?.title ?? '',
			motto: p?.motto ?? '',
			pins: p?.pins ?? []
		};
	};
	online = (seat: number) => this.player(seat)?.online ?? false;
	isBot = (seat: number) =>
		(this.player(seat)?.bot ?? false) || (this.snap?.handedOver.includes(seat) ?? false);
	isMuted = (seat: number) => this.muted.includes(seat);
	toggleMute = (seat: number) =>
		(this.muted = this.isMuted(seat)
			? this.muted.filter((s) => s !== seat)
			: [...this.muted, seat]);

	/** The vote to remove a player, if one is open (it passes once everyone else agrees). */
	kick = $derived(this.snap?.kick ?? null);
	/** Seats the engine counts as people: not handed over to a bot, not voted off. */
	people = $derived(
		this.rs.players.filter(
			(p) =>
				!(this.snap?.handedOver.includes(p.seat) ?? false) &&
				!(this.snap?.kicked.includes(p.seat) ?? false)
		).length
	);
	/**
	 * You may vote to remove `seat`: a person (not you, not a bot) while the game is on, with at
	 * least two others to agree (the engine refuses one player throwing out the other).
	 */
	canKick = (seat: number) =>
		!!this.#voteKick() &&
		this.people >= 3 &&
		seat !== this.me &&
		!this.isBot(seat) &&
		!(this.snap?.kicked.includes(seat) ?? false) &&
		this.snap?.stage.kind === 'playing' &&
		this.rs.phase === 'playing';
	canAgreeKick = $derived(
		!!this.kick && this.kick.needed.includes(this.me) && !this.kick.voted.includes(this.me)
	);

	/** Seats the table waits on, other than you. */
	waiting = $derived((this.snap?.waitingOn ?? []).filter((s) => s !== this.me));

	away = $derived(
		Object.entries(this.awaySince)
			.filter(([, t]) => this.now - t >= AWAY_NOTICE_S * 1000)
			.map(([seat, t]) => ({ seat: Number(seat), seconds: Math.floor((this.now - t) / 1000) }))
	);
	/** Away seats the table is actually stuck on: only those can be held responsible. */
	blocking = $derived(this.away.filter((a) => this.snap?.waitingOn.includes(a.seat)));
	canEnd = $derived(this.blocking.some((a) => a.seconds >= AWAY_END_S));
	vote = $derived(this.snap?.stall ?? null);
	votedOut = $derived(this.vote?.seats.includes(this.me) ?? false);
	canAgree = $derived(
		!!this.vote && this.vote.needed.includes(this.me) && !this.vote.voted.includes(this.me)
	);
	/** Whether the notice above the prompt has anything to say. */
	notice = $derived(
		(this.away.length > 0 || !!this.vote || !!this.kick) &&
			this.rs.phase === 'playing' &&
			this.snap?.stage.kind === 'playing'
	);

	stage = $derived(this.snap?.stage);
	over = $derived(this.stage?.kind === 'done' || this.stage?.kind === 'halted');

	/** Sends a move; a refused one becomes a toast rather than an error. */
	async send<A>(act: (action: A) => Promise<void>, action: A): Promise<void> {
		try {
			await act(action);
		} catch (e) {
			toast(e instanceof RuleError ? e.message : 'That move could not be sent.', 'warn');
			cue('ui.error');
		}
	}

	/**
	 * The status every table shares, or null when it's up to the game: finding a host, setting up,
	 * the runtime's rounds (named by `labels`), game over and a move on its way. `ready` is whether
	 * the game has a view yet.
	 */
	activityStatus(ready: boolean, labels: ActivityLabels): Status | null {
		const snap = this.snap;
		if (this.rs.phase === 'reconnecting') {
			const host = this.rs.players.find((p) => p.seat === this.rs.hostSeat)?.name ?? 'the host';
			return work(
				this.rs.awaiting === 'host'
					? `Waiting for ${host} to come back`
					: this.rs.awaiting === 'seat'
						? 'Getting back to the table'
						: this.rs.awaiting === 'others'
							? 'Waiting for the others'
							: 'Finding a new host'
			);
		}
		if (this.rs.paused) return work('Waiting for the others');
		if (!snap || !ready) {
			if (snap?.activity === 'joining') return work('Exchanging keys');
			if (snap?.activity === 'shuffling' && labels.setup) return work(labels.setup);
			return work('Setting up the table');
		}
		switch (snap.activity) {
			case 'shuffling':
				return work(labels.shuffling);
			case 'revealing':
				return work(labels.revealing);
			case 'drawing':
				return work(labels.drawing);
			case 'done':
			case 'halted':
				return wait('Game over');
		}
		if (this.rs.busy) return work('Sending');
		return null;
	}

	async castVote(seats: number[]) {
		this.voting = true;
		try {
			await this.#voteStall(seats);
		} catch (e) {
			toast(`Couldn't vote: ${(e as Error).message}`, 'warn');
		} finally {
			this.voting = false;
		}
	}

	async castKick(seat: number) {
		const vote = this.#voteKick();
		if (!vote) return;
		this.voting = true;
		try {
			await vote(seat);
		} catch (e) {
			toast(`Couldn't vote: ${(e as Error).message}`, 'warn');
		} finally {
			this.voting = false;
		}
	}

	#verb = (seats: number[], one: string, many: string) =>
		seats.length === 1 && seats[0] !== this.me ? one : many;

	/** Why a stopped game stopped, from the engine's reason and who forfeited. */
	stopped(reason: string, abandoned: number[], noContest: boolean): string {
		const m = /^seat (\d+): (.*)$/s.exec(reason);
		const author = m ? Number(m[1]) : null;
		const why = m ? m[2] : reason;
		if (noContest)
			return 'Players stopped responding and the rest ended the game. Too few were left to decide who was at fault, so nobody wins.';
		if (!abandoned.length) return `The game was stopped: ${why}.`;
		const names = list(abandoned.map(this.who));
		const forfeit = this.#verb(abandoned, 'forfeits', 'forfeit');
		if (abandoned.length === 1 && author === abandoned[0])
			return why.startsWith('left')
				? `${names} ${why} and ${forfeit}.`
				: `${names} left the game (${why}) and ${forfeit}.`;
		return `${names} stopped responding, so the others voted to end the game. ${names} ${forfeit}.`;
	}

	/**
	 * How the game ended, for the results sheet; null while it is on. `cheat` explains what a
	 * caught cheater did in this game.
	 */
	ending(
		standings: { seat: number; score: number; rank: number }[],
		cheat: string
	): {
		headline: string;
		message: string | null;
		tone: 'win' | 'neutral' | 'alert';
		standings: { seat: number; name: string; score: number; rank: number; you: boolean }[];
	} | null {
		const stage = this.stage;
		if (!stage || (stage.kind !== 'done' && stage.kind !== 'halted')) return null;
		if (stage.kind === 'halted')
			return { headline: 'The table stopped', message: stage.reason, tone: 'alert', standings: [] };
		if (stage.cheaters.length)
			return {
				headline: 'Cheating caught',
				message: `${list(stage.cheaters.map(this.name))} ${cheat}. Every other player's browser rejected it, and the game was stopped.`,
				tone: 'alert',
				standings: []
			};
		if (stage.reason)
			return {
				headline: 'Game over',
				message: this.stopped(stage.reason, stage.abandoned, stage.noContest),
				tone: 'neutral',
				standings: []
			};
		const rows = standings.map((p) => ({
			...p,
			name: this.name(p.seat),
			you: p.seat === this.me
		}));
		const first = rows[0];
		return {
			headline: first ? (first.you ? 'You win!' : `${first.name} wins`) : 'Game over',
			message: null,
			tone: 'win',
			standings: rows
		};
	}
}
