import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser } from "../supabase";

export default defineTool({
  name: "set_item_availability",
  title: "Mark a menu item sold out or available",
  description:
    "Mark one menu item sold out or available at one store. Only the business owner's account is allowed to do this. Use list_menu to find the item id.",
  inputSchema: {
    product_id: z.string().uuid().describe("The menu item's id from list_menu."),
    store: z.enum(["bronx", "manhattan"]).describe("Which store the change applies to."),
    sold_out: z.boolean().describe("true to mark sold out, false to mark available."),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  handler: async ({ product_id, store, sold_out }, ctx) => {
    if (!ctx.isAuthenticated()) return { content: [{ type: "text", text: "Not authenticated" }], isError: true };
    const supabase = supabaseForUser(ctx);
    const column = store === "bronx" ? "sold_out_bronx" : "sold_out_manhattan";
    const { data, error } = await supabase
      .from("products")
      .update({ [column]: sold_out })
      .eq("id", product_id)
      .select("name");
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    if (!data || data.length === 0) {
      return {
        content: [{ type: "text", text: "Nothing was changed: the item was not found, or this account is not the business owner." }],
        isError: true,
      };
    }
    const label = store === "bronx" ? "Bronx" : "Manhattan";
    return {
      content: [{ type: "text", text: `${data[0].name} is now ${sold_out ? "sold out" : "available"} at ${label}.` }],
    };
  },
});
