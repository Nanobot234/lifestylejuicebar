// Pure rules for connecting a client's EXISTING Stripe account by their approval
// (Stripe Connect OAuth). Kept free of Deno/network code so it can be tested.

// The one return address registered in the Stripe dashboard (Connect > OAuth).
export const CONNECT_REDIRECT_URI = "https://lifestyle1104.com/connect-stripe/callback";

// How long an approval link stays usable.
export const APPROVAL_LINK_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export function buildAuthorizeUrl(clientId: string, state: string): string {
  const params = new URLSearchParams({
    response_type: "code",
    client_id: clientId,
    scope: "read_write",
    state,
    redirect_uri: CONNECT_REDIRECT_URI,
  });
  return `https://connect.stripe.com/oauth/authorize?${params.toString()}`;
}

export interface ApprovalRequest {
  expires_at: string;
  completed_at: string | null;
}

/** An approval link works once, and only before it expires. */
export function approvalLinkProblem(request: ApprovalRequest | null, now: Date): string | null {
  if (!request) return "This approval link is not recognised. Ask for a new link.";
  if (request.completed_at) return "This approval link was already used. Ask for a new link.";
  if (new Date(request.expires_at).getTime() <= now.getTime()) {
    return "This approval link has expired. Ask for a new link.";
  }
  return null;
}

export interface AccountReadiness {
  charges_enabled?: boolean | null;
  capabilities?: { transfers?: string | null } | null;
}

/**
 * Checkout sends the order money to the store and keeps the platform fee, which
 * Stripe only allows when the store's account can take card payments AND
 * receive transfers. Payouts must never be switched to an account that can't.
 */
export function payoutSwitchProblem(account: AccountReadiness): string | null {
  if (!account.charges_enabled) {
    return "This Stripe account can't accept card payments yet. Its owner needs to finish its setup in Stripe first.";
  }
  if (account.capabilities?.transfers !== "active") {
    return "This Stripe account can't receive money sent from the platform yet (Stripe calls this the transfers capability).";
  }
  return null;
}
