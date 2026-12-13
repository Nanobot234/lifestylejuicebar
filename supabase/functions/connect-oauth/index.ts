// Connects a client's EXISTING Stripe account to the platform by their approval
// (Stripe Connect OAuth), then lets the business owner switch payouts to it.
//
//   start    (owner)  -> creates a one-time approval link to send to the client
//   complete (public) -> called by /connect-stripe/callback after the client
//                        approves; verified by the one-time state + Stripe's code
//   pending  (owner)  -> the latest approved account not yet used for payouts
//   activate (owner)  -> re-checks the account with Stripe, then switches payouts
//
// The code exchange needs the platform's own live secret key
// (STRIPE_CONNECT_LIVE_SECRET_KEY): the payments gateway does not proxy
// connect.stripe.com. Everything else goes through the gateway as usual.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3";
import { createStripeClient } from "../_shared/stripe.ts";
import { DEFAULT_PLATFORM_FEE_CENTS } from "../_shared/platform-fee.ts";
import {
  APPROVAL_LINK_TTL_MS,
  approvalLinkProblem,
  buildAuthorizeUrl,
  payoutSwitchProblem,
} from "../_shared/connect-oauth.ts";

const ENVIRONMENT = "live" as const;

const BodySchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("start") }),
  z.object({
    action: z.literal("complete"),
    code: z.string().min(1).max(500),
    state: z.string().min(16).max(200),
  }),
  z.object({ action: z.literal("pending") }),
  z.object({ action: z.literal("activate"), requestId: z.string().uuid() }),
]);

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

type Admin = ReturnType<typeof createClient>;

async function requireOwner(req: Request, admin: Admin): Promise<{ userId: string } | Response> {
  const token = req.headers.get("Authorization")?.replace("Bearer ", "");
  if (!token) return json({ error: "Unauthorized" }, 401);
  const { data } = await admin.auth.getUser(token);
  const user = data?.user;
  if (!user) return json({ error: "Unauthorized" }, 401);
  const { data: profile } = await admin.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (profile?.role !== "business_owner") return json({ error: "Forbidden" }, 403);
  return { userId: user.id };
}

function accountLabel(account: any): string {
  return (
    account?.business_profile?.name ||
    account?.settings?.dashboard?.display_name ||
    account?.email ||
    account?.id
  );
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const parsed = BodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ error: parsed.error.flatten() }, 400);
    const body = parsed.data;

    const admin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    );

    if (body.action === "complete") {
      const secretKey = Deno.env.get("STRIPE_CONNECT_LIVE_SECRET_KEY");
      if (!secretKey) return json({ error: "The approval step is not fully set up yet. Please try again later." }, 503);

      const { data: request } = await admin
        .from("connect_oauth_requests")
        .select("id, expires_at, completed_at")
        .eq("state", body.state)
        .maybeSingle();
      const problem = approvalLinkProblem(request as any, new Date());
      if (problem) return json({ error: problem }, 400);

      const tokenRes = await fetch("https://connect.stripe.com/oauth/token", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${secretKey}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({ grant_type: "authorization_code", code: body.code }),
      });
      const tokenBody = await tokenRes.json().catch(() => ({}));
      if (!tokenRes.ok || !tokenBody?.stripe_user_id) {
        // Never log the response wholesale: a success body carries access tokens.
        console.error(`Stripe approval exchange failed [${tokenRes.status}]: ${tokenBody?.error} ${tokenBody?.error_description}`);
        return json({ error: tokenBody?.error_description ?? "Stripe did not confirm the approval. Ask for a new link and try again." }, 400);
      }
      if (tokenBody.livemode !== true) {
        return json({ error: "That approval was for a Stripe test account, not the live one." }, 400);
      }
      const accountId = String(tokenBody.stripe_user_id);

      // Confirm the account is connected to the same platform checkout uses.
      const stripe = createStripeClient(ENVIRONMENT);
      const account = await stripe.accounts.retrieve(accountId);
      const label = accountLabel(account);

      const { data: claimed } = await admin
        .from("connect_oauth_requests")
        .update({
          completed_at: new Date().toISOString(),
          stripe_account_id: accountId,
          account_label: label,
        })
        .eq("id", (request as any).id)
        .is("completed_at", null)
        .select("id");
      if (!claimed?.length) return json({ error: "This approval link was already used. Ask for a new link." }, 400);

      return json({ connected: true, accountLabel: label });
    }

    const owner = await requireOwner(req, admin);
    if (owner instanceof Response) return owner;

    if (body.action === "start") {
      const clientId = Deno.env.get("STRIPE_CONNECT_LIVE_CLIENT_ID");
      if (!clientId) return json({ error: "The Stripe Connect client ID is not configured." }, 500);
      if (!Deno.env.get("STRIPE_CONNECT_LIVE_SECRET_KEY")) {
        return json({ error: "Add your platform's live Stripe secret key first, so the approval can be completed." }, 409);
      }
      const state = crypto.randomUUID().replaceAll("-", "") + crypto.randomUUID().replaceAll("-", "");
      const expiresAt = new Date(Date.now() + APPROVAL_LINK_TTL_MS).toISOString();
      const { error } = await admin.from("connect_oauth_requests").insert({
        state,
        environment: ENVIRONMENT,
        created_by: owner.userId,
        expires_at: expiresAt,
      });
      if (error) throw new Error(error.message);
      return json({ url: buildAuthorizeUrl(clientId, state), expiresAt });
    }

    if (body.action === "pending") {
      const { data: request } = await admin
        .from("connect_oauth_requests")
        .select("id, stripe_account_id, account_label, completed_at")
        .not("completed_at", "is", null)
        .is("activated_at", null)
        .order("completed_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (!request) return json({ pending: null });
      return json({
        pending: {
          requestId: request.id,
          accountId: request.stripe_account_id,
          accountLabel: request.account_label,
          approvedAt: request.completed_at,
        },
      });
    }

    // activate
    const { data: request } = await admin
      .from("connect_oauth_requests")
      .select("id, stripe_account_id, completed_at")
      .eq("id", body.requestId)
      .maybeSingle();
    if (!request?.completed_at || !request.stripe_account_id) {
      return json({ error: "That account has not been approved yet." }, 400);
    }
    const accountId = request.stripe_account_id as string;
    const stripe = createStripeClient(ENVIRONMENT);
    let account: any = await stripe.accounts.retrieve(accountId);

    if (account.charges_enabled && account.capabilities?.transfers !== "active") {
      // Ask Stripe to let the account receive transfers; harmless if refused.
      try {
        await stripe.accounts.update(accountId, { capabilities: { transfers: { requested: true } } });
        account = await stripe.accounts.retrieve(accountId);
      } catch (e) {
        console.error("Could not request transfers capability:", e instanceof Error ? e.message : e);
      }
    }

    const problem = payoutSwitchProblem(account);
    if (problem) return json({ switched: false, error: problem }, 409);

    const now = new Date().toISOString();
    const { error: upsertError } = await admin.from("connect_accounts").upsert(
      {
        environment: ENVIRONMENT,
        stripe_account_id: accountId,
        details_submitted: account.details_submitted ?? false,
        charges_enabled: true,
        payouts_enabled: account.payouts_enabled ?? false,
        platform_fee_cents: DEFAULT_PLATFORM_FEE_CENTS,
        updated_at: now,
      },
      { onConflict: "environment" },
    );
    if (upsertError) throw new Error(upsertError.message);
    await admin.from("connect_oauth_requests").update({ activated_at: now }).eq("id", request.id);

    return json({ switched: true, accountId });
  } catch (error) {
    console.error("connect-oauth error:", error instanceof Error ? error.message : error);
    return json({ error: error instanceof Error ? error.message : String(error) }, 500);
  }
});
