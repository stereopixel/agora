<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { onMount } from 'svelte';
	import BuildStamp from '#lib/design/BuildStamp.svelte';
	import { expansionLabel, expansionsOf, gameInfo, seatsOf } from '#lib/engine/index.js';
	import { inviteQuery, parseInvite } from '#lib/net/invite.js';
	import { isValidCode, passwordFromHash, passwordHash } from '#lib/net/room-code.js';
	import { profile, updateProfile } from '#lib/profile/profile.svelte.js';
	import { IdbStore } from '#lib/protocol/store.js';
	import Invite, { type InviteGame } from '#lib/screens/Invite.svelte';
	import RoomProblem from '#lib/screens/RoomProblem.svelte';

	const invite = parseInvite(page.url.searchParams);
	const valid = isValidCode(invite.code);
	/** The room page, with what the link said and its password (kept in the fragment). */
	const room = `/room?${inviteQuery(invite)}`;
	const hash = passwordHash(passwordFromHash(page.url.hash));

	function details(): InviteGame | null {
		const info = invite.game && gameInfo(invite.game);
		if (!info) return null;
		const [min, max] = seatsOf(info, invite.config);
		const size = invite.seats ?? (min === max ? min : `${min}–${max}`);
		const xs = expansionsOf(info, invite.config);
		return {
			id: info.id,
			name: info.name,
			blurb: info.blurb,
			time: info.time,
			details: `${size} players · ${info.describe(invite.config, invite.seats)}`,
			expansions: xs.map((x) => expansionLabel(x, invite.config)),
			rules: `/rules?game=${info.id}${xs.map((x) => `&expansion=${x.id}`).join('')}`
		};
	}

	/** Nothing is shown until we know this browser has no seat there already. */
	let ready = $state(false);
	onMount(async () => {
		const saved = valid
			? await Promise.resolve()
					.then(() => new IdbStore().load(invite.code))
					.catch(() => null)
			: null;
		if (!saved) {
			ready = true;
			return;
		}
		const { game, practice } = saved.record;
		const query = inviteQuery({ code: invite.code, game });
		// Replaced, so Back doesn't bounce straight to the table again.
		void goto(`/room?${practice ? 'practice=1&' : ''}${query}${hash}`, { replaceState: true });
	});

	function join(name: string) {
		if (name) updateProfile({ name });
		void goto(`${room}${hash}`);
	}
</script>

<svelte:head><title>Join a table · Agora</title></svelte:head>

{#if !valid}
	<RoomProblem
		title="That code doesn't look right"
		body="Table codes are five letters or digits, like K7QXM."
	/>
{:else if ready}
	<Invite code={invite.code} game={details()} name={profile.name} onJoin={join}>
		{#snippet footer()}<BuildStamp />{/snippet}
	</Invite>
{/if}
