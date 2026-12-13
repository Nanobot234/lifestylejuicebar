# Live order screen
- [x] Create a separate owner-only order screen with large tickets and tablet layout.
- [x] Synchronize incoming orders and status changes, with visible and optional sound alerts.
- [x] Keep the dashboard and add a link to the live screen.
- [x] Verify ordering logic, live status changes across two staff screens, simulated simultaneous arrivals, and tablet/phone display.

# Existing Stripe account connection
- [x] Save the owner-provided Connect client ID as STRIPE_CONNECT_LIVE_CLIENT_ID.
- [ ] Add client-authorized connection of an existing Stripe account. Blocked on a verified supported live token-exchange connection; current managed connection does not proxy the OAuth endpoint, and the existing standalone Stripe credential has test-key format. Do not switch the payout account before authorization.