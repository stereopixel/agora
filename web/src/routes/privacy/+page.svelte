<script lang="ts">
	import { relayAvailable, runtimeConfig } from '#lib/config.js';
	import LegalPage from '#lib/screens/LegalPage.svelte';
	import Operator from '#lib/screens/Operator.svelte';

	const config = runtimeConfig();
	const { store, operator } = config;
	const relay = relayAvailable();
	const cloud = config.signaling === 'cloud';
</script>

<LegalPage title="Privacy" updated="29 November 2026">
	<p>
		<strong>The short version:</strong> you can play without an account. There are no ads, no
		analytics and no tracking. Games run between the players' browsers, so the other players can see
		your IP address{relay ? ' unless you turn on “Hide my IP address” in Settings' : ''}. We keep as
		little as we can.
	</p>

	<h2>Who is responsible</h2>
	<Operator {operator} />

	<h2>What other players see</h2>
	<ul>
		<li>
			<strong>Your IP address.</strong> Browsers at a table connect straight to each other, the way
			video calls do, so each one can see the others' addresses (which can give a rough location).
			{#if relay}
				With <strong>Hide my IP address</strong> on (Settings), your browser connects only through our
				relay server, and the other players see the relay's address instead of yours.
			{/if}
		</li>
		<li>
			The name you choose, your moves, table talk, and a code that identifies your seat's key.
		</li>
		<li>
			Your profile: avatar, title, motto and the achievements you pinned. Your stats and the games
			you played are never sent.
		</li>
		<li>
			The look you picked for your cards or pieces{store
				? ', and which looks your account owns'
				: ''}.
		</li>
		<li>
			Hidden cards stay hidden: they're encrypted with a key split between all players, so not even
			the host sees your hand.
		</li>
	</ul>

	<h2>What our servers see</h2>
	<ul>
		<li>
			<strong>Connecting players.</strong>
			{#if cloud}
				Browsers find each other through the public PeerJS server (peerjs.com), which sees your IP
				address and the table code.
			{:else}
				Browsers find each other through our signaling server, which sees your IP address and the
				table code while you're connected.
			{/if}
			Your browser also asks public STUN servers (Google, Cloudflare) for its own public address, which
			shows them your IP address.
		</li>
		{#if relay}
			<li>
				<strong>The relay.</strong> When a direct connection isn't possible, or you chose to hide your
				address, game traffic passes through our relay server. It sees the addresses involved and how
				much is sent, but the traffic is encrypted between the browsers and the relay can't read it. Its
				log records the addresses of each relayed connection and is rotated out within days. Relay passwords
				are issued per visit and expire within hours.
			</li>
		{/if}
		<li>
			<strong>Limits against abuse.</strong> To stop floods, our servers count requests per IP address
			for a minute or so, in memory only.
		</li>
		<li>
			<strong>Logs.</strong> Our web server's request log doesn't record IP addresses. If something goes
			wrong in the server itself, its error message can include the address involved. Logs never include
			what you sent, and they're rotated out within days.
		</li>
	</ul>

	<h2>What stays in your browser</h2>
	<ul>
		<li>
			Your name, profile (avatar, title, motto, pins), theme, card colours, looks and the
			hide-my-address choice, in local storage.
		</li>
		<li>
			The games you finished (who played, places, achievements), in IndexedDB, until you clear them
			on your profile.
		</li>
		<li>
			For each table you're at: your seat's keys and the game so far, in IndexedDB, so you can
			reload the page and carry on. It's removed when you leave the table, and after a week at the
			latest.
		</li>
		{#if !store}
			<li>No cookies.</li>
		{/if}
	</ul>

	{#if store}
		<h2>If you make an account</h2>
		<p>Accounts are only needed to buy looks.</p>
		<ul>
			<li>
				<strong>Your email address</strong>, to send sign-in codes. We don't send anything else.
			</li>
			<li>
				<strong>A sign-in cookie</strong> that keeps you signed in. It's the only cookie we set, and only
				once you sign in.
			</li>
			<li>
				<strong>What you bought.</strong> Payments go through <strong>Polar</strong> (polar.sh), our merchant
				of record: Polar collects your payment and billing details under its own privacy policy and tells
				us which item you bought. We never see your card.
			</li>
			<li>
				You can delete your account at any time on the account page. That deletes your email,
				sign-ins and purchases from our database. Polar keeps its sale records as tax law requires.
			</li>
		</ul>
	{/if}

	<h2>Why, and your rights</h2>
	<p>
		We process this data to run the games you ask for{store ? ' and the purchases you make' : ''}
		(Art. 6(1)(b) GDPR) and to keep the site safe from abuse (Art. 6(1)(f)). You can ask us what we hold
		about you, have it corrected or deleted, object, or ask for a copy, by email to the contact above.
		You can also complain to a data protection authority.
	</p>
</LegalPage>
