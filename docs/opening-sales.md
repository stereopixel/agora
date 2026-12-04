# Opening sales

Everything for selling looks is built and shipped, switched off by `STORE=false`. While it is off:

- the API serves no sign-in, account, catalog, checkout or token routes (404);
- nginx answers 404 for `/store` and `/account`;
- nothing on the site mentions buying.

Players still pick the free looks, and every seat's look and badge already travel in the signed log. Turning sales on is therefore configuration only: no rebuild, no protocol change, and no client left behind.

## 1. Rehearse on the sandbox

1. **Products.** In the [Polar sandbox](https://sandbox.polar.sh), create an organization and an access token (products read and write, checkouts write, customer sessions write). Put it in `.env`:

   ```sh
   POLAR_ACCESS_TOKEN=polar_oat_…   # sandbox
   POLAR_SERVER=sandbox
   ```

   Then create the products:

   ```sh
   cd server && bun run store:sync           # prints the plan
   cd server && bun run store:sync --apply   # creates every paid skin and pack
   ```

   Prices come from `server/store-prices.json` (minor units). A test in `web/` fails if it and the catalog ever disagree.
2. **Webhook.** Expose the API, e.g. `cloudflared tunnel --url http://localhost:4300`. In Polar's settings, add a webhook to `https://<tunnel>/api/webhooks/polar` with the events `order.paid` and `order.refunded`. Put its secret in `.env` as `POLAR_WEBHOOK_SECRET`.
3. **Start the stack.** `just up-sales` runs it with `STORE=true` on the sandbox. Email codes go to the API log unless SMTP is set (`EMAIL_MODE=log` in development).
4. **Smoke test:**
   1. Sign in at `/account`, then buy a pack in `/store` with Polar's test card `4242 4242 4242 4242`.
   2. Check the account page lists the pack.
   3. Open a table: the pack's skins are offered in the lobby's "Your look". Every other player sees them, and a guest who picks a paid skin they don't own sees the default on everyone else's screen.
   4. Refund the order in Polar. The item goes from the account at once, and from tables within 7 days, when the token expires.

## 2. Open for real

1. **Production organization.** In Polar production, verify the organization and set up payouts and tax. Create a production access token.
2. **Settings.** In the production `.env`:

   ```sh
   STORE=true
   POLAR_ACCESS_TOKEN=polar_oat_…   # production
   POLAR_SERVER=production
   POLAR_WEBHOOK_SECRET=…            # from the production webhook below
   EMAIL_MODE=smtp
   SMTP_HOST=… SMTP_PORT=587 SMTP_USER=… SMTP_PASS=…
   SMTP_FROM="Agora <no-reply@your.domain>"
   ```

   The API refuses to start in production with `STORE=true` unless all of these are set (and `POLAR_SERVER=production`).
3. **Products.** `cd server && bun run store:sync --apply` against production.
4. **Webhook.** Add `https://<your domain>/api/webhooks/polar` with `order.paid` and `order.refunded`.
5. **Restart.** `docker compose up -d server web`. The web container rewrites `/config.js` and the nginx gate from `STORE` at start.
6. **Smoke test.** Repeat the sandbox one with a real purchase, then refund it.

## Changing what's for sale

- **New skin or pack:** add it to `web/src/lib/skins/catalog.ts` and price it in `server/store-prices.json`. Deploy the web build first (old builds ignore items they don't know), then `store:sync --apply`.
- **New price:** edit `store-prices.json` and run `store:sync --apply`. It replaces the product's price.
- **Stop selling something:** archive the product in Polar. Buyers keep it, because the item is still in their entitlements.

## Closing sales again

Set `STORE=false` and restart `server` and `web`. The store, accounts and sign-in disappear. Items people own keep showing until their tokens expire (at most 7 days), then fall back to defaults. Nothing is deleted: reopening restores everything, and webhooks (refunds) keep working while closed.
