# Live order screen
- [x] Create a separate owner-only order screen with large tickets and tablet layout.
- [x] Synchronize incoming orders and status changes, with visible and optional sound alerts.
- [x] Keep the dashboard and add a link to the live screen.
- [x] Verify ordering logic, live status changes across two staff screens, simulated simultaneous arrivals, and tablet/phone display.

# Existing Stripe account connection
- [x] Save the owner-provided Connect client ID as STRIPE_CONNECT_LIVE_CLIENT_ID.
- [x] Build the approval link (Dashboard > Payouts), the /connect-stripe/callback page and the owner-confirmed payout switch.
- [ ] Waiting on owner: add the platform's live Stripe secret key (STRIPE_CONNECT_LIVE_SECRET_KEY) in the secure form.
- [ ] Waiting on owner: in Stripe > Settings > Connect > OAuth settings, add redirect https://lifestyle1104.com/connect-stripe/callback, then publish.
- [ ] After the client approves: press "Use this account for payouts" and confirm a real checkout loads with the 65-cent fee (Stripe may refuse if the account can't receive transfers).
