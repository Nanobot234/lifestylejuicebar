# Architecture rules
- Keep Connect fee defaults and fee calculation in `supabase/functions/_shared/platform-fee.ts` with tests so onboarding, status and checkout agree.
- Keep the staff live-order workspace at a separate owner-protected route from the records dashboard so operational tickets remain uncluttered.
- Load live tickets with a joined orders/items query and invalidate it from effect-scoped Realtime subscriptions plus polling so concurrent order and item changes converge safely.
- Update live order statuses with a compare-and-set against the current status so simultaneous staff actions cannot silently overwrite each other.
- Keep live queue ordering and status progression in a pure utility with tests so multiple incoming tickets follow a deterministic workflow.
- Await restored account details before completing authentication loading so direct protected-page visits do not redirect signed-in staff prematurely.- Keep store hours, location-priced categories, and per-store price/sold-out rules in a pure tested utility so menu, checkout and dashboard agree.

- Author the app's MCP server only in `src/lib/mcp/` (one `defineTool` per file); `supabase/functions/mcp/index.ts` is generated and deployed only on publish.
- MCP tools reach data only through `supabaseForUser` so the caller's OAuth identity and RLS decide access; never a service-role key.
- Every sign-in path must honour the validated `next` param (`oauthReturnPath`) so the `/.lovable/oauth/consent` flow returns to its authorization.
- Browser-agent (WebMCP) tools are registered with `useWebMCP` in the page that owns the controls and wrapped in `runWebMCPTool`; keep them out of `defineMcp`.
- Connect an existing Stripe account only through `connect-oauth` (one-time state, code exchanged server-side with the platform's own secret key); the gateway does not proxy connect.stripe.com.
- A client's approval never switches payouts by itself: the owner activates it, gated by `payoutSwitchProblem` in `_shared/connect-oauth.ts`, so checkout never points at an account Stripe would reject.
- Checkout re-checks sold-out against the current menu before payment, and `create-cart-checkout` repeats it with `_shared/availability.ts`, so an item marked sold out after it was added cannot be paid for.
