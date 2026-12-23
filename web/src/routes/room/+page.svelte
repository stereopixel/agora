<script lang="ts">
	import { isTelling } from '#lib/design/motion/telling.svelte.js';
	import { replaceState } from '$app/navigation';
	import { page } from '$app/state';
	import { untrack } from 'svelte';
	import { account, tableBadge } from '#lib/account/account.svelte.js';
	import { api } from '#lib/account/api.js';
	import { runtimeConfig } from '#lib/config.js';
	import BuildStamp from '#lib/design/BuildStamp.svelte';
	import SiteFooter from '#lib/design/SiteFooter.svelte';
	import LookPicker from '#lib/design/LookPicker.svelte';
	import {
		expansionLabel,
		expansionsOf,
		gameInfo,
		seatsOf,
		games,
		readyGames,
		isGameId,
		loadGame,
		tableTitle,
		configFromParams
	} from '#lib/engine/index.js';
	import { loadGameUi, type GameUi, type LeaveMode } from '#lib/games/registry.js';
	import PlayerCard from '#lib/design/PlayerCard.svelte';
	import { toast } from '#lib/design/toast.svelte.js';
	import { inviteQuery } from '#lib/net/invite.js';
	import { clientIdFor } from '#lib/net/identity.js';
	import { achievement } from '#lib/profile/achievements.js';
	import { earnedFrom, listGames, recordGame } from '#lib/profile/history.js';
	import { profile, publicProfile, updateProfile } from '#lib/profile/profile.svelte.js';
	import { entryFor } from '#lib/profile/record.js';
	import { holdTable } from '#lib/net/one-tab.js';
	import { browserLobbies } from '#lib/protocol/lobbies.js';
	import { MemoryNetwork, NetError } from '#lib/net/link.js';
	import { PeerNetwork } from '#lib/net/peer.js';
	import {
		isValidCode,
		makeCode,
		normalizeCode,
		passwordFromHash,
		passwordHash
	} from '#lib/net/room-code.js';
	import { randomBot, Room, type RoomState } from '#lib/protocol/room.js';
	import { IdbStore } from '#lib/protocol/store.js';
	import Lobby from '#lib/screens/Lobby.svelte';
	import RoomProblem from '#lib/screens/RoomProblem.svelte';
	import { lookIds, tableNow, viewFor } from '#lib/skins/look.svelte.js';
	import { SLOTS, skinsOfItem } from '#lib/skins/catalog.js';
	import NotifyAsk from '#lib/design/NotifyAsk.svelte';
	import { notifyTable } from '#lib/notify/turn.svelte.js';
	import { resolveLooks } from '#lib/skins/resolve.js';

	const params = page.url.searchParams;
	/**
	 * `?practice=1`: you and bots, all in this browser. Nothing goes over the network; the table
	 * is saved here, and its code goes into the URL so a reload resumes it.
	 */
	const practice = params.get('practice') === '1';
	const code = practice
		? normalizeCode(params.get('code') ?? '') || makeCode()
		: normalizeCode(params.get('code') ?? '');
	const wantsHost = practice || params.get('host') === '1';
	/** The game a new table is opened for (`?game=`). */
	const wantedGame = params.get('game') ?? 'quayside';
	/** What a guest's invite said, until the host says what the table plays. */
	const invitedGame = params.get('game') ?? '';
	/** `?bot=1` plays this seat automatically (demos and end-to-end tests). */
	const autoplay = params.get('bot') === '1';
	const watching = () => (window as unknown as { __watch?: boolean }).__watch;
	/** `?seats=4`: the table size, for games that take a range. */
	const wantedSeats = Number(params.get('seats')) || undefined;
	const valid = isValidCode(code);
	/** Seeded or explicitly autostarted practice tables deal immediately without pausing in the lobby. */
	const autostartPractice = practice && (params.has('seed') || params.get('autostart') === '1');
	/** A private table's password, from the link's fragment (`#pw=`) or toggled live in the lobby. */
	let password = $state(practice ? '' : passwordFromHash(page.url.hash));
	/** Joins again with the password the host asked for. */
	function retryWithPassword(typed: string) {
		location.hash = passwordHash(typed);
		location.reload();
	}

	function configFromUrl(game: string) {
		const info = gameInfo(game);
		return info && configFromParams(info, params);
	}

	let rs = $state.raw<RoomState | null>(null);
	let fatal = $state<{ title: string; body: string; trace: string[] } | null>(null);
	let room: Room | null = null;
	/** Another tab of this browser is at this table: `asked` before this one takes over from it. */
	let elsewhere = $state(false);
	let takeOver = $state(false);
	function playHere() {
		elsewhere = false;
		takeOver = true;
	}

	$effect(() => {
		if (!valid || elsewhere) return;
		const take = takeOver;
		let gone = false;
		let release: (() => void) | null = null;
		// Only `valid` (the URL) decides the room: the profile and config are read once.
		untrack(async () => {
			try {
				release = await holdTable(code, {
					take,
					onTaken: () => {
						takeOver = false;
						elsewhere = true;
					}
				});
				if (gone) return release?.();
				if (!release) {
					elsewhere = true;
					return;
				}
				const store = new IdbStore();
				const opts = {
					network: practice ? new MemoryNetwork() : new PeerNetwork(),
					store,
					lobbies: browserLobbies(),
					name: profile.name || 'Player',
					// Everyone at the table sees it; they check it again on arrival.
					profile: (({ avatar, title, motto, pins }) => ({ avatar, title, motto, pins }))(
						publicProfile()
					),
					autoplay: autoplay ? randomBot : undefined,
					// Bots at a practice table take a moment, like people would.
					botDelayMs: autoplay ? 120 : practice ? 650 : undefined,
					// ...and wait for the table to have told the last one. (An end-to-end test's players
					// don't, unless the test asks one to watch: `__watch`.)
					botHold: autoplay ? () => !!watching() && isTelling() : isTelling,
					practice,
					// `?seed=`: the same deal and bots again, for a practice table only.
					seed: practice ? (params.get('seed') ?? undefined) : undefined,
					// Nobody else could take over a practice table: claim it at once on a reload.
					claimStepMs: practice ? 100 : undefined,
					onChange: (s: RoomState) => {
						if (!gone) rs = s;
					},
					// Practice tables are private: nobody else would see a badge.
					badge: practice ? undefined : tableBadge,
					entitlementKeys: runtimeConfig().entitlementKeys,
					look: (g: string) => (isGameId(g) ? lookIds(g) : []),
					password: password || undefined,
					clientId: practice ? undefined : clientIdFor(code)
				};
				// A seat saved in this browser always resumes, even on the host's link.
				const saved = await store.load(code);
				const r =
					wantsHost && !saved
						? await Room.host(
								code,
								wantedGame,
								opts,
								configFromUrl(wantedGame),
								wantedSeats ?? gameInfo(wantedGame)?.defaultSeats
							)
						: await Room.join(code, opts);
				if (gone) return r.destroy();
				room = r;
				rs = r.state();
				if (practice && !saved) {
					const url = new URL(location.href);
					url.searchParams.set('code', code);
					url.searchParams.set('game', wantedGame);
					replaceState(url, {});
					const info = gameInfo(wantedGame);
					const [min, max] = info ? seatsOf(info, configFromUrl(wantedGame)) : [4, 4];
					const asked = wantedSeats ?? info?.defaultSeats ?? max;
					const seats = r.state().room?.seats ?? Math.min(max, Math.max(min, asked));
					for (let i = 1; i < seats; i++) await r.addBot();
				}
				if (autoplay)
					(window as unknown as { __agora?: () => RoomState }).__agora = () => r.state();
			} catch (e) {
				if (gone) return;
				fatal = explain(e);
			}
		});
		const bye = () => room?.destroy();
		// Back to a page the browser kept as it was: its links are gone, so load it again.
		const back = (e: PageTransitionEvent) => e.persisted && location.reload();
		window.addEventListener('pagehide', bye);
		window.addEventListener('pageshow', back);
		return () => {
			gone = true;
			window.removeEventListener('pagehide', bye);
			window.removeEventListener('pageshow', back);
			room?.destroy();
			room = null;
			rs = null;
			release?.();
		};
	});

	// The badge carries only what the look uses: ask again when the look changes in the lobby.
	$effect(() => {
		const g = rs?.room?.game;
		if (g && isGameId(g)) lookIds(g);
		room?.refreshBadge();
	});

	function explain(e: unknown) {
		if (e instanceof NetError) {
			if (e.kind === 'unavailable')
				return {
					title: 'No table with that code',
					body: `Nobody is hosting ${code} right now. Check the code, or ask the host to share the link again.`,
					trace: e.trace
				};
			if (e.kind === 'taken')
				return {
					title: 'That code is taken',
					body: 'Another table is using this code. Start a new one from the home page.',
					trace: e.trace
				};
			return { title: "Couldn't connect", body: e.message, trace: e.trace };
		}
		return { title: 'Something went wrong', body: String((e as Error)?.message ?? e), trace: [] };
	}

	const game = $derived(rs?.room?.game ?? (wantsHost ? wantedGame : invitedGame));
	const info = $derived(gameInfo(game));
	/** The game's table UI, fetched (with its engine) once the game is known. */
	let ui = $state.raw<GameUi | null>(null);
	let engine = $state<string | null>(null);
	$effect(() => {
		const g = game;
		ui = null;
		if (!g) return;
		Promise.all([loadGameUi(g), loadGame(g)]).then(
			([loaded, build]) => {
				if (g !== game) return;
				ui = loaded;
				engine = build.engine;
			},
			(e) => (fatal = explain(e))
		);
	});
	const seats = $derived(rs?.room?.seats ?? info?.seats[1] ?? 4);
	const full = $derived((rs?.players.length ?? 0) >= seats);

	// Seeded/autostart practice tables deal as soon as the bots are seated; regular practice opens
	// in the Practice Lobby so the player can tweak options and click "Start practice".
	let dealt = false;
	$effect(() => {
		if (autostartPractice && rs?.phase === 'lobby' && full && !dealt) {
			dealt = true;
			room?.start();
		}
	});

	const players = $derived(
		(rs?.players ?? []).map((p) => ({
			seat: p.seat,
			name: p.name,
			bot: p.bot,
			online: p.online,
			you: p.seat === rs?.seat,
			host: p.seat === rs?.hostSeat,
			avatar: p.profile?.avatar || null,
			title: p.profile?.title ?? ''
		}))
	);
	/** The seat whose card is open in the lobby. */
	let card = $state<number | null>(null);
	const carded = $derived(card === null ? null : rs?.players.find((p) => p.seat === card));

	/**
	 * A finished game goes into this browser's history (once per table), with what the engine
	 * judged this seat earned; anything new gets a toast.
	 */
	let startedAt: number | null = null;
	let recorded = false;
	$effect(() => {
		if (rs?.phase === 'playing' && startedAt === null) startedAt = Date.now();
		if (recorded || !rs) return;
		const entry = entryFor(rs, { practice, startedAt });
		if (!entry) return;
		recorded = true;
		void (async () => {
			const ids = games().map((g) => g.id);
			const before = new Set(earnedFrom(await listGames(), ids));
			await recordGame(entry);
			const after = earnedFrom(await listGames(), ids);
			for (const id of after.filter((a) => !before.has(a))) {
				const a = achievement(id);
				if (a) toast(`Achievement: ${a.name}. ${a.how}`, 'info', 6000);
			}
		})();
	});
	/** The table's config: the host's (once known), or what this link asks for. */
	const tableConfig = $derived(
		(rs?.room?.config ?? configFromUrl(game) ?? info?.defaultConfig ?? {}) as Record<
			string,
			unknown
		>
	);
	/** Code-only invite link (`/join?code=XXXXX`, plus `#pw=` in fragment when private). */
	const invite = $derived(`${page.url.origin}/join?${inviteQuery(code)}${passwordHash(password)}`);
	const expansions = $derived(
		info ? expansionsOf(info, tableConfig).map((x) => expansionLabel(x, tableConfig)) : []
	);
	const rulesUrl = $derived(
		info
			? `/rules?game=${info.id}${expansionsOf(info, tableConfig)
					.map((x) => `&expansion=${x.id}`)
					.join('')}`
			: undefined
	);
	const details = $derived.by(() => {
		if (!info) return '';
		const config = tableConfig;
		const size = rs?.room?.seats;
		const n =
			size ??
			(info.seats[0] === info.seats[1] ? info.seats[0] : `${info.seats[0]}–${info.seats[1]}`);
		const label = n === 1 ? '1 player' : `${n} players`;
		return `${label} · ${info.describe(config, size)}`;
	});

	async function configureLobby(next: {
		game?: string;
		seats?: number;
		config?: Record<string, unknown>;
	}) {
		if (!room) return;
		const ok = await room.configure(next);
		if (!ok) return;
		const cur = room.state().room;
		if (cur) {
			const url = new URL(location.href);
			url.searchParams.set('game', cur.game);
			url.searchParams.set('seats', String(cur.seats));
			replaceState(url, {});
		}
	}

	function setLobbyPassword(pw: string | null) {
		const clean = pw?.trim() ?? '';
		password = clean;
		room?.setPassword(clean || null);
		const url = new URL(location.href);
		url.hash = passwordHash(clean);
		replaceState(url, {});
	}

	function renameSeat(next: string) {
		const clean = next.trim();
		if (!clean) return;
		updateProfile({ name: clean });
		room?.rename(clean);
	}

	/** What went wrong, when we're not at the table. */
	function problem(): { title: string; body: string } {
		if (!valid)
			return {
				title: "That code doesn't look right",
				body: 'Table codes are five letters or digits, like K7QXM.'
			};
		if (elsewhere)
			return {
				title: 'This table is open in another tab',
				body: 'Only one tab can hold your seat. Go back to that tab, or carry on here instead.'
			};
		if (fatal) return fatal;
		const message = rs?.message ?? '';
		switch (rs?.refusal) {
			case 'password':
				return {
					title: 'This table is private',
					body: password
						? 'That password is wrong. Check it with the host.'
						: 'Ask the host for the password, or for their invite link.'
				};
			case 'removed':
				return { title: 'You were removed', body: message };
			case 'locked':
			case 'full':
			case 'started':
			case 'busy':
				return { title: "You can't join this table", body: message };
		}
		if (rs?.phase === 'closed')
			return {
				title: message.includes('voted you off') ? 'You were voted off' : 'The table closed',
				body: message
			};
		return { title: "Couldn't keep the table going", body: message };
	}

	const act = (a: unknown) => room?.act(a) ?? Promise.resolve();
	async function leave(mode: LeaveMode) {
		if (mode !== 'save') await room?.leave(mode);
		location.href = '/';
	}
	/** Out of the lobby on purpose: a guest's chair is free at once, a host's table closes. */
	async function leaveLobby() {
		await room?.leave();
		location.href = '/';
	}
	/** Deals a fresh practice table: without its code, the URL opens a new one. */
	async function playAgain() {
		room?.destroy();
		await new IdbStore().remove(code);
		const url = new URL(location.href);
		url.searchParams.delete('code');
		location.replace(url);
	}
	const voteStall = (seats: number[]) => room?.voteStall(seats) ?? Promise.resolve();
	const voteKick = (seat: number) => room?.voteKick(seat) ?? Promise.resolve();
	const again = practice ? { label: 'Play again', onclick: playAgain } : null;

	const store = runtimeConfig().store;
	/** Items this browser's account owns (only while the store is open). */
	const owned = $derived(store ? (account.me?.items ?? []) : []);
	/** Coin prices, for the look picker's styles you don't own (only while the store is open). */
	let prices = $state.raw<Record<string, number>>({});
	$effect(() => {
		if (store && account.status === 'unknown') void account.refreshIfSignedIn();
	});
	$effect(() => {
		if (!store) return;
		api
			.catalog()
			.then((c) => (prices = c.coins))
			.catch(() => {});
	});
	/**
	 * What every seat shows, from the signed looks and badges. A practice table has no badges
	 * (nobody else would see them), so this browser's own items count for its own seat.
	 */
	const skins = $derived.by(() => {
		if (!rs || !isGameId(game)) return undefined;
		const badges = practice
			? Array.from({ length: seats }, (_, s) => (s === rs?.seat ? { items: owned } : null))
			: rs.badges;
		// dev only: `?skin=<id>` shows a style as if owned, to review a skin's art on a real table
		const tryOn = import.meta.env.DEV ? params.getAll('skin') : [];
		// the shop's `?try=<item>`: a practice table (which nobody else sees) wears a look to try it
		const trying = practice ? params.getAll('try') : [];
		return resolveLooks(game, seats, rs.looks, badges, {
			ids: [
				...trying.flatMap((i) => skinsOfItem(i).map((s) => s.id)),
				...tryOn,
				...Object.values(viewFor(game))
			],
			items: [...owned, ...tryOn, ...trying]
		});
	});
	// move notifications: only an online table that is being played names itself (never practice)
	const playing = $derived(
		!!rs && (rs.phase === 'playing' || (rs.phase === 'reconnecting' && !!rs.snapshot))
	);
	$effect(() => {
		if (practice || !valid || !playing || !info) return;
		const live = { code, title: tableTitle(info, tableConfig) };
		notifyTable.live = live;
		return () => {
			if (notifyTable.live === live) notifyTable.live = null;
		};
	});
	// what Settings' "Table style" offers: this table's dressing and what this browser may show
	$effect(() => {
		if (!skins || !isGameId(game)) return;
		const g = game;
		const room = SLOTS[g].filter((sl) => sl.scope === 'room');
		tableNow.game = g;
		tableNow.dressed = Object.fromEntries(room.map((sl) => [sl.id, skins.shown[0]![sl.id]!]));
		tableNow.items = owned;
		return () => {
			if (tableNow.game === g) tableNow.game = null;
		};
	});
</script>

<svelte:head>
	<title>
		{practice
			? `Practice ${info ? tableTitle(info, tableConfig) : ''}`
			: valid
				? `${info ? tableTitle(info, tableConfig) : 'Table'} ${code}`
				: 'Table not found'}
		· Agora
	</title>
</svelte:head>

{#if ui && rs && (rs.phase === 'playing' || (rs.phase === 'reconnecting' && rs.snapshot))}
	<div class="contents" style={skins?.room}>
		<ui.Table {rs} {act} {leave} {voteStall} {voteKick} {again} {practice} {skins} />
	</div>
	{#if !practice}<NotifyAsk />{/if}
{:else if !valid || fatal || elsewhere || rs?.phase === 'closed' || rs?.phase === 'failed'}
	<RoomProblem
		{...problem()}
		password={rs?.refusal === 'password' ? { value: password, retry: retryWithPassword } : null}
		action={elsewhere
			? { label: 'Play here', onclick: playHere }
			: valid && (fatal || rs?.phase === 'failed') && !rs?.refusal
				? { label: 'Try again', onclick: () => location.reload() }
				: null}
		network={!!fatal?.trace.length || fatal?.title === "Couldn't connect"}
		trace={fatal?.trace ?? []}
	/>
{:else}
	<Lobby
		{code}
		{invite}
		game={{ id: game, name: info?.name ?? 'Table', blurb: info?.blurb ?? '' }}
		{info}
		games={readyGames()}
		config={tableConfig}
		{expansions}
		{practice}
		{details}
		{seats}
		{players}
		{rulesUrl}
		isHost={rs?.isHost ?? wantsHost}
		connecting={!rs
			? practice
				? 'Setting up'
				: wantsHost
					? 'Opening the table'
					: 'Connecting'
			: rs.phase === 'reconnecting'
				? rs.awaiting === 'host'
					? 'Waiting for the host to come back'
					: 'Finding your table'
				: autostartPractice && !full
					? 'Seating the bots'
					: autostartPractice
						? 'Starting'
						: null}
		connectingHint={rs?.awaiting === 'host'
			? 'Their connection dropped. Your chair is kept for you.'
			: undefined}
		onLeave={leaveLobby}
		onAddBot={() => room?.addBot()}
		onFillBots={() => room?.fillBots()}
		onStart={() => room?.start()}
		onConfigure={configureLobby}
		onPassword={practice ? undefined : setLobbyPassword}
		onRename={renameSeat}
		isPrivate={rs?.private ?? !!password}
		password={rs?.isHost && rs.private ? password : null}
		locked={rs?.locked ?? false}
		onRemove={(seat) => room?.kick(seat)}
		onPlayer={(seat) => (card = seat)}
		onLock={(on) => {
			room?.lock(on);
			if (room) rs = room.state();
		}}
	>
		{#snippet look()}
			{#if isGameId(game) && !practice}
				<LookPicker
					{game}
					seat={rs?.seat ?? 0}
					creator={rs ? rs.seat === 0 : wantsHost}
					{owned}
					{prices}
					store={store ? '/store' : null}
				/>
			{/if}
		{/snippet}
		{#snippet footer()}
			<SiteFooter><BuildStamp {engine} /></SiteFooter>
		{/snippet}
	</Lobby>
	{#if carded}
		<PlayerCard
			bind:open={() => card !== null, (v) => !v && (card = null)}
			seat={carded.seat}
			profile={{
				name: carded.name,
				avatar: carded.profile?.avatar ?? '',
				title: carded.profile?.title ?? '',
				motto: carded.profile?.motto ?? '',
				pins: carded.profile?.pins ?? []
			}}
			bot={carded.bot}
			you={carded.seat === rs?.seat}
		/>
	{/if}
{/if}
