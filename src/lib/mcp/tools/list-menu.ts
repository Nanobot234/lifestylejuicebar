import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser } from "../supabase";
import { isLocationPriced } from "../../stores";

const num = (v: unknown) => (v == null ? null : Number(v));

export default defineTool({
  name: "list_menu",
  title: "List menu items",
  description:
    "List LifeStyle Juice Bar menu items with ingredients, prices per store (Bronx and Manhattan) and sold-out status. Optionally filter by category.",
  inputSchema: {
    category: z
      .string()
      .min(1)
      .optional()
      .describe(
        "Menu category, e.g. 'superfood blends', 'protein blends', 'fresh juice', 'cold-pressed juice', 'bowls', 'toast', 'protein bites', 'sea moss', 'juice cleanse'.",
      ),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ category }, ctx) => {
    if (!ctx.isAuthenticated()) return { content: [{ type: "text", text: "Not authenticated" }], isError: true };
    const supabase = supabaseForUser(ctx);
    let query = supabase
      .from("products")
      .select("id, name, description, category, price, price_bronx, price_manhattan, sold_out_bronx, sold_out_manhattan, is_shippable")
      .order("category")
      .order("name")
      .limit(300);
    if (category) query = query.eq("category", category.trim().toLowerCase());
    const { data, error } = await query;
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    const items = (data ?? []).map((row) => {
      const base = Number(row.price);
      const perStore = isLocationPriced(row.category ?? "");
      return {
        id: String(row.id),
        name: String(row.name),
        description: String(row.description ?? ""),
        category: String(row.category ?? ""),
        price_bronx: perStore ? num(row.price_bronx) ?? base : base,
        price_manhattan: perStore ? num(row.price_manhattan) ?? base : base,
        sold_out_bronx: !!row.sold_out_bronx,
        sold_out_manhattan: !!row.sold_out_manhattan,
        ships: !!row.is_shippable,
      };
    });
    return { content: [{ type: "text", text: JSON.stringify(items) }], structuredContent: { items } };
  },
});
