import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser } from "../supabase";

export default defineTool({
  name: "get_order",
  title: "Get order details",
  description:
    "Get one order by its six-character order number, including its items, status and total. Only returns orders the signed-in account may see.",
  inputSchema: {
    order_number: z.string().trim().min(1).max(20).describe("The order number shown on the confirmation, e.g. Q66TZY."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ order_number }, ctx) => {
    if (!ctx.isAuthenticated()) return { content: [{ type: "text", text: "Not authenticated" }], isError: true };
    const supabase = supabaseForUser(ctx);
    const { data, error } = await supabase
      .from("orders")
      .select("order_number, status, total_amount, created_at, order_items(quantity, price_at_purchase, special_instructions, products(name))")
      .eq("order_number", order_number.toUpperCase())
      .maybeSingle();
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    if (!data) return { content: [{ type: "text", text: "No order with that number is visible to this account." }], isError: true };
    const rawItems = (data.order_items ?? []) as unknown as Array<{
      quantity: number;
      price_at_purchase: number | string;
      special_instructions: string | null;
      products: { name: string } | { name: string }[] | null;
    }>;
    const order = {
      order_number: String(data.order_number ?? ""),
      status: String(data.status ?? ""),
      total: Number(data.total_amount),
      created_at: String(data.created_at),
      items: rawItems.map((item) => {
        const product = Array.isArray(item.products) ? item.products[0] : item.products;
        return {
          name: String(product?.name ?? "Item"),
          quantity: Number(item.quantity),
          price: Number(item.price_at_purchase),
          note: String(item.special_instructions ?? ""),
        };
      }),
    };
    return { content: [{ type: "text", text: JSON.stringify(order) }], structuredContent: { order } };
  },
});
