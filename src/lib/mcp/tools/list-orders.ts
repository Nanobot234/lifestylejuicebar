import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser } from "../supabase";

export default defineTool({
  name: "list_orders",
  title: "List orders",
  description:
    "List the orders the signed-in account may see, newest first: a customer sees their own orders, the business owner sees all orders. Optionally filter by status.",
  inputSchema: {
    status: z.enum(["pending", "preparing", "ready", "completed"]).optional().describe("Only orders with this status."),
    limit: z.number().int().min(1).max(100).optional().describe("Maximum orders to return (default 25)."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ status, limit }, ctx) => {
    if (!ctx.isAuthenticated()) return { content: [{ type: "text", text: "Not authenticated" }], isError: true };
    const supabase = supabaseForUser(ctx);
    let query = supabase
      .from("orders")
      .select("order_number, status, total_amount, created_at")
      .order("created_at", { ascending: false })
      .limit(limit ?? 25);
    if (status) query = query.eq("status", status);
    const { data, error } = await query;
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    const orders = (data ?? []).map((row) => ({
      order_number: String(row.order_number ?? ""),
      status: String(row.status ?? ""),
      total: Number(row.total_amount),
      created_at: String(row.created_at),
    }));
    return { content: [{ type: "text", text: JSON.stringify(orders) }], structuredContent: { orders } };
  },
});
