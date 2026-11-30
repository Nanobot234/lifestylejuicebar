import { auth, defineMcp } from "@lovable.dev/mcp-js";
import listMenuTool from "./tools/list-menu";
import getStoreInfoTool from "./tools/get-store-info";
import listOrdersTool from "./tools/list-orders";
import getOrderTool from "./tools/get-order";
import setItemAvailabilityTool from "./tools/set-item-availability";

// Vite inlines the stable ref; the runtime SUPABASE_URL may be a proxy that fails issuer matching.
const projectRef = import.meta.env["VITE_SUPABASE_PROJECT_ID"] ?? "project-ref-unset";

export default defineMcp({
  name: "lifestyle-juice-bar",
  title: "LifeStyle Juice Bar",
  version: "0.1.0",
  instructions:
    "Tools for LifeStyle Juice Bar. Browse the menu with per-store prices and sold-out status, look up store hours and addresses, and read the signed-in account's orders. What each caller can see or change follows their account's permissions.",
  auth: auth.oauth.issuer({
    issuer: `https://${projectRef}.supabase.co/auth/v1`,
    acceptedAudiences: "authenticated",
  }),
  tools: [listMenuTool, getStoreInfoTool, listOrdersTool, getOrderTool, setItemAvailabilityTool],
});
