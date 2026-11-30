import { defineTool } from "@lovable.dev/mcp-js";
import { CLOSED_NOTE, STORES } from "../../stores";

export default defineTool({
  name: "get_store_info",
  title: "Get store locations and hours",
  description: "Return the addresses and opening hours of the Bronx and Manhattan LifeStyle Juice Bar stores.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: () => {
    const stores = STORES.map(({ id, label, address, hours }) => ({ id, label, address, hours }));
    return {
      content: [{ type: "text", text: JSON.stringify({ stores, note: CLOSED_NOTE }) }],
      structuredContent: { stores, note: CLOSED_NOTE },
    };
  },
});
