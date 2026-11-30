import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";

interface AuthorizationDetails {
  client?: { name?: string } | null;
  redirect_uri?: string;
  redirect_url?: string;
  redirect_to?: string;
  scope?: string;
  user?: { email?: string } | null;
}

const SCOPE_LABELS: Record<string, string> = {
  openid: "Confirm who you are",
  profile: "Share your basic profile",
  email: "Share your email address",
};

function hostOf(uri?: string): string {
  if (!uri) return "";
  try {
    return new URL(uri).host;
  } catch {
    return "";
  }
}

/** Consent screen shown when an outside assistant asks to connect to a LifeStyle Juice Bar account. */
export default function OAuthConsent() {
  const [params] = useSearchParams();
  const authorizationId = params.get("authorization_id") ?? "";
  const [details, setDetails] = useState<AuthorizationDetails | null>(null);
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"approve" | "deny" | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!authorizationId) {
        setError("This connection link is missing its request. Start again from the app you are connecting.");
        return;
      }
      const { data: sess } = await supabase.auth.getSession();
      if (!sess.session) {
        const next = window.location.pathname + window.location.search;
        window.location.href = "/login?next=" + encodeURIComponent(next);
        return;
      }
      if (active) setEmail(sess.session.user.email ?? "");
      const { data, error } = await supabase.auth.oauth.getAuthorizationDetails(authorizationId);
      if (!active) return;
      if (error) {
        setError("This connection request is invalid or has expired. Start again from the app you are connecting.");
        return;
      }
      const result = data as AuthorizationDetails | null;
      const immediate = result?.redirect_url ?? result?.redirect_to;
      if (immediate && !result?.client) {
        window.location.href = immediate;
        return;
      }
      setDetails(result);
    })().catch(() => {
      if (active) setError("Something went wrong loading this connection request. Please try again.");
    });
    return () => {
      active = false;
    };
  }, [authorizationId]);

  async function decide(approve: boolean) {
    setBusy(approve ? "approve" : "deny");
    setError(null);
    try {
      const { data, error } = approve
        ? await supabase.auth.oauth.approveAuthorization(authorizationId)
        : await supabase.auth.oauth.denyAuthorization(authorizationId);
      const result = data as AuthorizationDetails | null;
      const target = result?.redirect_url ?? result?.redirect_to;
      if (error || !target) {
        setBusy(null);
        setError(approve ? "The connection could not be approved. Please try again." : "The connection could not be cancelled. Please try again.");
        return;
      }
      window.location.href = target;
    } catch {
      setBusy(null);
      setError("Something went wrong. Please try again.");
    }
  }

  async function switchAccount() {
    await supabase.auth.signOut();
    const next = window.location.pathname + window.location.search;
    window.location.href = "/login?next=" + encodeURIComponent(next);
  }

  const clientName = details?.client?.name || "An app";
  const scopes = (details?.scope ?? "").split(/\s+/).filter(Boolean);
  const host = hostOf(details?.redirect_uri);

  return (
    <main className="min-h-screen bg-muted/40 flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md bg-background border border-border rounded-xl shadow-sm p-8">
        {!details && !error && (
          <div className="flex items-center justify-center gap-3 py-8 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin" />
            Loading connection request…
          </div>
        )}

        {!details && error && (
          <div role="alert" className="text-center space-y-3 py-4">
            <h1 className="text-xl font-bold">Can't connect</h1>
            <p className="text-muted-foreground">{error}</p>
          </div>
        )}

        {details && (
          <div className="space-y-6">
            <div className="space-y-2">
              <h1 className="text-2xl font-bold">Connect {clientName} to LifeStyle Juice Bar</h1>
              <p className="text-muted-foreground">This lets {clientName} use this app as you.</p>
            </div>

            <div className="rounded-lg border border-border p-4 text-sm space-y-1">
              <p className="text-muted-foreground">Signed in as</p>
              <p className="font-medium break-all">{email || "your account"}</p>
              <button type="button" onClick={switchAccount} className="text-sm underline text-muted-foreground">
                Use a different account
              </button>
            </div>

            <div className="text-sm space-y-2">
              <p className="font-medium">{clientName} will be able to:</p>
              <ul className="list-disc pl-5 space-y-1 text-muted-foreground">
                <li>Browse the menu, store hours and locations</li>
                <li>See the orders your account can see</li>
                <li>Make the changes your account is allowed to make</li>
                {scopes.map((scope) => (
                  <li key={scope}>{SCOPE_LABELS[scope] ?? `Additional permission requested: ${scope}`}</li>
                ))}
              </ul>
              {host && <p className="text-muted-foreground">You'll be sent back to {host}.</p>}
              <p className="text-muted-foreground">This does not bypass this app's permissions.</p>
            </div>

            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}

            <div className="flex flex-col gap-3">
              <Button disabled={busy !== null} onClick={() => decide(true)}>
                {busy === "approve" ? "Connecting…" : "Approve"}
              </Button>
              <Button variant="outline" disabled={busy !== null} onClick={() => decide(false)}>
                {busy === "deny" ? "Cancelling…" : "Cancel connection"}
              </Button>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
