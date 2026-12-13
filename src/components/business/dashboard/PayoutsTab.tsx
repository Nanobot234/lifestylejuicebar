/**
 * Stripe Connect payouts admin panel.
 *
 * Lets the business owner onboard the store's own Stripe account (Express).
 * Once onboarding is complete, customer payments are sent straight to that
 * account and the platform keeps a fixed fee per order.
 */
import React, { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { getStripeEnvironment } from "@/lib/stripe";
import { toast } from "sonner";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { Loader2, ExternalLink, CheckCircle2, AlertCircle, Copy } from "lucide-react";

interface ConnectStatus {
  connected: boolean;
  accountId?: string;
  detailsSubmitted?: boolean;
  chargesEnabled?: boolean;
  payoutsEnabled?: boolean;
  platformFeeCents?: number;
}

interface PendingApproval {
  requestId: string;
  accountId: string;
  accountLabel: string;
}

/** Calls the existing-account connection function and returns its real error text. */
async function callConnectOAuth(body: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke("connect-oauth", { body });
  if (!error) return { data, error: null as string | null };
  let message = "Something went wrong. Please try again.";
  if (error instanceof FunctionsHttpError) {
    const details = await error.context.json().catch(() => null);
    if (typeof details?.error === "string") message = details.error;
  }
  return { data: null, error: message };
}

const PayoutsTab = () => {
  const [status, setStatus] = useState<ConnectStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [approvalLink, setApprovalLink] = useState<string | null>(null);
  const [creatingLink, setCreatingLink] = useState(false);
  const [pending, setPending] = useState<PendingApproval | null>(null);
  const [switching, setSwitching] = useState(false);

  const environment = (() => {
    try {
      return getStripeEnvironment();
    } catch {
      return "sandbox" as const;
    }
  })();

  const loadStatus = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase.functions.invoke("connect-status", {
      body: { environment },
    });
    if (error) {
      console.error("connect-status failed:", error);
      toast.error("Could not load payout status");
    } else {
      setStatus(data as ConnectStatus);
    }
    const approval = await callConnectOAuth({ action: "pending" });
    setPending((approval.data?.pending as PendingApproval | null) ?? null);
    setLoading(false);
  }, [environment]);

  const createApprovalLink = async () => {
    setCreatingLink(true);
    const { data, error } = await callConnectOAuth({ action: "start" });
    setCreatingLink(false);
    if (error || !data?.url) {
      toast.error(error ?? "Could not create the approval link");
      return;
    }
    setApprovalLink(data.url as string);
  };

  const copyApprovalLink = async () => {
    if (!approvalLink) return;
    await navigator.clipboard.writeText(approvalLink);
    toast.success("Link copied");
  };

  const usePendingAccount = async () => {
    if (!pending) return;
    setSwitching(true);
    const { error } = await callConnectOAuth({ action: "activate", requestId: pending.requestId });
    setSwitching(false);
    if (error) {
      toast.error(error);
      return;
    }
    toast.success("Payouts now go to this Stripe account");
    loadStatus();
  };

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const startOnboarding = async () => {
    setStarting(true);
    const { data, error } = await supabase.functions.invoke("connect-onboard", {
      body: { environment, returnUrl: `${window.location.origin}/business-dashboard` },
    });
    setStarting(false);
    if (error || !data?.url) {
      console.error("connect-onboard failed:", error, data);
      toast.error(data?.error ?? "Could not start Stripe onboarding");
      return;
    }
    window.location.href = data.url as string;
  };

  const feeLabel = `$${((status?.platformFeeCents ?? 65) / 100).toFixed(2)}`;
  const ready = Boolean(status?.chargesEnabled);

  return (
    <div className="p-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            Payouts &amp; Connected Account
            <Badge variant={environment === "live" ? "default" : "secondary"}>
              {environment === "live" ? "Live mode" : "Test mode"}
            </Badge>
          </CardTitle>
          <CardDescription>
            Connect the store's own Stripe account so order payments land there directly. A {feeLabel} platform
            fee is deducted from each order automatically.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {loading ? (
            <div className="flex items-center gap-2 text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Checking status…
            </div>
          ) : (
            <>
              <div className="flex items-start gap-2">
                {ready ? (
                  <CheckCircle2 className="h-5 w-5 text-green-600 mt-0.5" />
                ) : (
                  <AlertCircle className="h-5 w-5 text-amber-600 mt-0.5" />
                )}
                <div className="text-sm">
                  {ready ? (
                    <p className="font-medium">
                      Connected — payments are routed to the store's Stripe account.
                    </p>
                  ) : status?.connected ? (
                    <p className="font-medium">
                      Onboarding started but not finished. Continue below to unlock payouts.
                    </p>
                  ) : (
                    <p className="font-medium">No connected account yet. Start onboarding below.</p>
                  )}
                  {status?.accountId && (
                    <p className="text-muted-foreground">Account: {status.accountId}</p>
                  )}
                  {status?.connected && (
                    <ul className="text-muted-foreground mt-2 space-y-1">
                      <li>Details submitted: {status.detailsSubmitted ? "Yes" : "No"}</li>
                      <li>Can accept charges: {status.chargesEnabled ? "Yes" : "No"}</li>
                      <li>Payouts enabled: {status.payoutsEnabled ? "Yes" : "No"}</li>
                    </ul>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <Button onClick={startOnboarding} disabled={starting}>
                  {starting && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
                  {status?.connected ? "Continue Stripe onboarding" : "Connect Stripe account"}
                  <ExternalLink className="h-4 w-4 ml-2" />
                </Button>
                <Button variant="outline" onClick={loadStatus} disabled={loading}>
                  Refresh status
                </Button>
              </div>

              <div className="border-t pt-4 space-y-3">
                <div>
                  <p className="font-medium">Already have a Stripe account?</p>
                  <p className="text-sm text-muted-foreground">
                    Create an approval link and send it to the person who owns the store's Stripe account. They
                    sign in to Stripe and approve — no new account needed. The link works once and lasts 7 days.
                  </p>
                </div>

                {pending && (
                  <div className="rounded-md border p-3 space-y-2" data-testid="pending-approval">
                    <p className="text-sm">
                      <span className="font-medium">{pending.accountLabel}</span> approved the connection
                      <span className="text-muted-foreground"> ({pending.accountId})</span>. Payouts have not
                      been switched yet.
                    </p>
                    <Button onClick={usePendingAccount} disabled={switching}>
                      {switching && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
                      Use this account for payouts
                    </Button>
                  </div>
                )}

                {approvalLink && (
                  <div className="flex gap-2">
                    <input
                      readOnly
                      value={approvalLink}
                      aria-label="Approval link"
                      className="flex-1 min-w-0 rounded-md border bg-muted px-3 py-2 text-sm"
                      onFocus={(e) => e.currentTarget.select()}
                    />
                    <Button variant="outline" onClick={copyApprovalLink}>
                      <Copy className="h-4 w-4 mr-2" /> Copy
                    </Button>
                  </div>
                )}

                <Button variant="secondary" onClick={createApprovalLink} disabled={creatingLink}>
                  {creatingLink && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
                  {approvalLink ? "Create a new approval link" : "Create approval link"}
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default PayoutsTab;
