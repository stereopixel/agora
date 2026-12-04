<script lang="ts">
	import { runtimeConfig } from '#lib/config.js';
	import LegalPage from '#lib/screens/LegalPage.svelte';

	const { store, operator } = runtimeConfig();
	const who = operator.name || 'the people named in the imprint';
</script>

<LegalPage title="Terms of use" updated="29 November 2026">
	<p>
		Agora is run by {who} (see the <a href="/imprint">imprint</a>). By playing here you agree to
		these terms. They're short on purpose.
	</p>

	<h2>Playing</h2>
	<ul>
		<li>Playing is free and needs no account.</li>
		<li>
			Games run in your browser and the other players' browsers, connected to each other. We can't
			see or control what happens at a table, and we can't restore a game that was lost.
		</li>
		<li>
			Be decent to the people you play with. Don't use a table, your name or table talk to harass
			anyone, and don't try to break or overload the site or other players' browsers.
		</li>
		<li>
			Hosts can remove people from their lobby, and the players at a table can vote someone off it.
			A bot then plays that seat.
		</li>
	</ul>

	{#if store}
		<h2>Buying looks</h2>
		<ul>
			<li>
				Looks are cosmetic: card backs, tables, boards and pieces. They never change how a game
				plays.
			</li>
			<li>
				Purchases are one-time payments, handled by <strong>Polar</strong> as the merchant of record.
				Polar sells you the item and handles the payment, invoice, taxes and refunds; its terms apply
				to the sale.
			</li>
			<li>
				What you buy is tied to your account and shows at every table you sit at. If a purchase is
				refunded, the item goes away within a week.
			</li>
			<li>You can delete your account at any time from the account page.</li>
		</ul>
	{/if}

	<h2>No warranty</h2>
	<p>
		The site is provided as it is, free of charge, and may change or stop at any time. As far as the
		law allows, we're not liable for lost games, outages or anything that happens between players.
		Nothing here limits rights you have by law as a consumer.
	</p>

	<h2>Changes</h2>
	<p>
		If these terms change, the new version is posted here with its date. Questions go to the contact
		in the <a href="/imprint">imprint</a>.
	</p>
</LegalPage>
