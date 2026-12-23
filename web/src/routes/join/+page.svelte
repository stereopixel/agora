<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { onMount } from 'svelte';
	import BuildStamp from '#lib/design/BuildStamp.svelte';
	import { expansionLabel, expansionsOf, gameInfo, gameTime } from '#lib/engine/index.js';
	import { inviteQuery, parseInvite } from '#lib/net/invite.js';
	import { NetError } from '#lib/net/link.js';
	import { PeerNetwork } from '#lib/net/peer.js';
	import { isValidCode, passwordFromHash, passwordHash } from '#lib/net/room-code.js';
	import { profile, updateProfile } from '#lib/profile/profile.svelte.js';
	import { Room, type RoomPreview } from '#lib/protocol/room.js';
	import { IdbStore } from '#lib/protocol/store.js';
	import Invite, { type InviteGame, type InviteStatus } from '#lib/screens/Invite.svelte';
	import RoomProblem from '#lib/screens/RoomProblem.svelte';

	const invite = parseInvite(page.url.searchParams);
	const valid = isValidCode(invite.code);
	const hashPassword = passwordFromHash(page.url.hash);

	/** Nothing is shown until we know this browser doesn't already hold a seat at this table. */
	let checkedSaved = $state(false);
	let status = $state<InviteStatus>('loading');
	let preview = $state.raw<RoomPreview | null>(null);
	let error = $state<string | null>(null);
	let attempt = $state(0);
	/** Tries left on our own: a host reloading its page is back in a few seconds. */
	let retries = 2;
	let closePeek: (() => void) | null = null;

	onMount(async () => {
		const saved = valid
			? await Promise.resolve()
					.then(() => new IdbStore().load(invite.code))
					.catch(() => null)
			: null;
		if (!saved) {
			checkedSaved = true;
			return;
		}
		const { game, practice } = saved.record;
		const hash = passwordHash(hashPassword);
		void goto(`/room?${practice ? 'practice=1&' : ''}code=${invite.code}&game=${game}${hash}`, {
			replaceState: true
		});
	});

	$effect(() => {
		if (!valid || !checkedSaved) return;
		void attempt;
		let gone = false;
		status = 'loading';
		error = null;
		preview = null;
		closePeek?.();
		closePeek = null;

		const again = () => {
			retries--;
			setTimeout(() => !gone && attempt++, 1000);
		};
		Room.peek(invite.code, new PeerNetwork(), {
			timeoutMs: 8000,
			onUpdate: (next) => {
				if (!gone) preview = next;
			},
			onClose: (over) => {
				if (gone) return;
				if (!over) return again();
				status = 'not-found';
				error = 'The host closed this table.';
			}
		}).then(
			({ preview: first, close }) => {
				if (gone) return close();
				closePeek = close;
				preview = first;
				status = 'ready';
				retries = 2;
			},
			(e) => {
				if (gone) return;
				if (retries > 0) return again();
				if (e instanceof NetError && (e.kind === 'unavailable' || e.kind === 'timeout')) {
					status = 'not-found';
					error = `Nobody is hosting ${invite.code} right now. Check the code, or ask the host if the table is still open.`;
				} else {
					status = 'error';
					error = e instanceof Error ? e.message : String(e);
				}
			}
		);

		return () => {
			gone = true;
			closePeek?.();
			closePeek = null;
		};
	});

	const game = $derived.by<InviteGame | null>(() => {
		const p = preview;
		if (!p) return null;
		const info = gameInfo(p.game);
		if (!info) return null;
		const config = (p.config ?? info.defaultConfig) as Record<string, unknown>;
		const xs = expansionsOf(info, config);
		return {
			id: info.id,
			name: info.name,
			blurb: info.blurb,
			time: gameTime(info.minutes),
			details: `${p.seats} ${p.seats === 1 ? 'player' : 'players'} · ${info.describe(config, p.seats)}`,
			expansions: xs.map((x) => expansionLabel(x, config)),
			rules: `/rules?game=${info.id}${xs.map((x) => `&expansion=${x.id}`).join('')}`,
			hostName: p.hostName,
			seated: p.players,
			seats: p.seats,
			started: p.started,
			full: p.full,
			locked: p.locked,
			private: p.private
		};
	});

	function join(name: string, typedPassword?: string) {
		if (name) updateProfile({ name });
		closePeek?.();
		closePeek = null;
		const pw = typedPassword || hashPassword;
		void goto(`/room?${inviteQuery(invite.code)}${passwordHash(pw)}`);
	}
</script>

<svelte:head>
	<title>{game ? `Join ${game.name} (${invite.code})` : `Join table ${invite.code}`} · Agora</title>
</svelte:head>

{#if !valid}
	<RoomProblem
		title="That code doesn't look right"
		body="Table codes are five letters or digits, like K7QXM."
	/>
{:else if checkedSaved}
	<Invite
		code={invite.code}
		{status}
		{game}
		{error}
		needsPassword={!!game?.private && !hashPassword}
		name={profile.name}
		onJoin={join}
		onRetry={() => (attempt += 1)}
	>
		{#snippet footer()}<BuildStamp />{/snippet}
	</Invite>
{/if}
