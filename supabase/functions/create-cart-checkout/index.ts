// Creates an embedded Stripe Checkout session for a one-time cart order.
// Works for logged-in customers and guests. Prices are built dynamically from
// the cart (price_data) because the menu catalog lives in our own database.
import { createClient } from "npm:@supabase/supabase-js@2";
import { type StripeEnv, createStripeClient } from "../_shared/stripe.ts";
import { platformFeeCents as resolvePlatformFeeCents } from "../_shared/platform-fee.ts";
import { soldOutNames } from "../_shared/availability.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface CartItem {
  name: string;
  description?: string;
  price: number;
  quantity: number;
  productId?: string;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const body = await req.json();
    const environment: StripeEnv = body.environment === "live" ? "live" : "sandbox";
    const items: CartItem[] = Array.isArray(body.items) ? body.items : [];
    const fees = Number(body.fees ?? 0);
    const tax = Number(body.tax ?? 0);
    const returnUrl: string = typeof body.returnUrl === "string" ? body.returnUrl : "";

    if (items.length === 0) throw new Error("Cart is empty");
    if (!returnUrl.startsWith("http")) throw new Error("Invalid return URL");

    // Resolve the signed-in user, if any (guests are allowed).
    let userId: string | undefined;
    let customerEmail: string | undefined = body.customerEmail;
    const authHeader = req.headers.get("Authorization");
    if (authHeader) {
      const supabase = createClient(
        Deno.env.get("SUPABASE_URL") ?? "",
        Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      );
      const { data } = await supabase.auth.getUser(authHeader.replace("Bearer ", ""));
      if (data.user) {
        userId = data.user.id;
        customerEmail = data.user.email ?? customerEmail;
      }
    }

    const stripe = createStripeClient(environment);

    // Stripe Connect: if the store's payout account is onboarded, route the
    // payment to it and keep the configured platform fee on our account.
    const admin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    );
    // Refuse payment for anything the store filling the order has marked sold out.
    const store = body.store === "bronx" || body.store === "manhattan" ? body.store : null;
    const productIds = [...new Set(items.map((i) => i.productId).filter((id): id is string => typeof id === "string" && UUID_RE.test(id)))];
    if (productIds.length > 0) {
      const { data: menu, error: menuError } = await admin
        .from("products")
        .select("id, name, sold_out_bronx, sold_out_manhattan")
        .in("id", productIds);
      if (menuError) throw new Error("Could not check item availability");
      const unavailable = soldOutNames(productIds, menu ?? [], store);
      if (unavailable.length > 0) {
        return new Response(
          JSON.stringify({ error: `Sold out: ${unavailable.join(", ")}. Please remove ${unavailable.length > 1 ? "them" : "it"} from your cart.` }),
          { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
    }

    const { data: connect } = await admin
      .from("connect_accounts")
      .select("stripe_account_id, charges_enabled, platform_fee_cents")
      .eq("environment", environment)
      .maybeSingle();
    const platformFeeCents = resolvePlatformFeeCents(
      Boolean(connect?.charges_enabled), connect?.platform_fee_cents,
    );
    // `on_behalf_of` makes the connected account the settlement merchant, so
    // Stripe's processing fees are charged to the store, not the platform.
    const connectTransfer = connect?.charges_enabled
      ? {
          application_fee_amount: platformFeeCents,
          on_behalf_of: connect.stripe_account_id as string,
          transfer_data: { destination: connect.stripe_account_id as string },
        }
      : {};

    const lineItems = items.map((item) => ({
      price_data: {
        currency: "usd",
        product_data: {
          name: String(item.name).slice(0, 250),
          ...(item.description ? { description: String(item.description).slice(0, 500) } : {}),
        },
        unit_amount: Math.round(Number(item.price) * 100),
      },
      quantity: Math.max(1, Math.round(Number(item.quantity) || 1)),
    }));

    if (fees > 0) {
      lineItems.push({
        price_data: {
          currency: "usd",
          product_data: { name: "Delivery / Shipping" },
          unit_amount: Math.round(fees * 100),
        },
        quantity: 1,
      });
    }
    if (tax > 0) {
      lineItems.push({
        price_data: {
          currency: "usd",
          product_data: { name: "Sales Tax" },
          unit_amount: Math.round(tax * 100),
        },
        quantity: 1,
      });
    }
    // The platform fee is passed on to the customer as its own line item, so the
    // store still receives the full order total after the fee is deducted.
    if (platformFeeCents > 0) {
      lineItems.push({
        price_data: {
          currency: "usd",
          product_data: { name: "Service Fee" },
          unit_amount: platformFeeCents,
        },
        quantity: 1,
      });
    }

    const session = await stripe.checkout.sessions.create({
      line_items: lineItems,
      mode: "payment",
      ui_mode: "embedded_page",
      return_url: returnUrl,
      ...(customerEmail ? { customer_email: customerEmail } : {}),
      payment_intent_data: { description: "Lifestyle 1104 order", ...connectTransfer },
      metadata: {
        ...(userId ? { userId } : { userId: "guest" }),
      },
    });

    return new Response(JSON.stringify({ clientSecret: session.client_secret }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("create-cart-checkout error:", error);
    const message = error instanceof Error ? error.message : String(error);
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
