import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import Layout from "@/components/Layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";

/**
 * Where Stripe sends the store's Stripe account owner after they approve (or
 * decline) connecting their existing account. Public: the one-time code in the
 * link is what proves the request, so no site sign-in is needed.
 */
async function completeApproval(code: string, state: string): Promise<{ accountLabel: string }> {
  const { data, error } = await supabase.functions.invoke("connect-oauth", {
    body: { action: "complete", code, state },
  });
  if (error) {
    let message = "We couldn't confirm the approval. Please ask for a new link.";
    if (error instanceof FunctionsHttpError) {
      const body = await error.context.json().catch(() => null);
      if (typeof body?.error === "string") message = body.error;
    }
    throw new Error(message);
  }
  return data as { accountLabel: string };
}

const ConnectStripeCallback = () => {
  const [params] = useSearchParams();
  const code = params.get("code");
  const state = params.get("state");
  const declined = params.get("error");

  const { data, error, isLoading } = useQuery({
    queryKey: ["connect-stripe-callback", code, state],
    queryFn: () => completeApproval(code as string, state as string),
    enabled: Boolean(code && state && !declined),
    retry: false,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });

  let icon = <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />;
  let title = "Confirming with Stripe…";
  let description = "This takes a few seconds. Please keep this page open.";

  if (declined) {
    icon = <AlertCircle className="h-6 w-6 text-amber-600" />;
    title = "Connection not approved";
    description = "Nothing was connected. If that was a mistake, ask for a new link and approve it in Stripe.";
  } else if (!code || !state) {
    icon = <AlertCircle className="h-6 w-6 text-amber-600" />;
    title = "This link is incomplete";
    description = "Open the approval link you were sent again, and approve it in Stripe.";
  } else if (error) {
    icon = <AlertCircle className="h-6 w-6 text-destructive" />;
    title = "We couldn't confirm the approval";
    description = (error as Error).message;
  } else if (data && !isLoading) {
    icon = <CheckCircle2 className="h-6 w-6 text-green-600" />;
    title = "Stripe account connected";
    description = `${data.accountLabel} is now connected to Lifestyle 1104. You can close this page — nothing else is needed from you.`;
  }

  return (
    <Layout>
      <div className="container mx-auto px-4 py-12">
        <Card className="max-w-md mx-auto">
          <CardHeader>
            <CardTitle className="flex items-center gap-2" data-testid="connect-callback-title">
              {icon}
              {title}
            </CardTitle>
            <CardDescription data-testid="connect-callback-description">{description}</CardDescription>
          </CardHeader>
          <CardContent />
        </Card>
      </div>
    </Layout>
  );
};

export default ConnectStripeCallback;
