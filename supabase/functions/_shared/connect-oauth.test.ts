import { expect, test } from "bun:test";
import {
  approvalLinkProblem,
  buildAuthorizeUrl,
  CONNECT_REDIRECT_URI,
  payoutSwitchProblem,
} from "./connect-oauth";

const now = new Date("2026-12-13T12:00:00Z");
const future = "2026-12-14T12:00:00Z";

test("approval link carries the platform client id, the one-time code and the site return address", () => {
  const url = new URL(buildAuthorizeUrl("ca_123", "abc"));
  expect(url.origin + url.pathname).toBe("https://connect.stripe.com/oauth/authorize");
  expect(url.searchParams.get("client_id")).toBe("ca_123");
  expect(url.searchParams.get("state")).toBe("abc");
  expect(url.searchParams.get("redirect_uri")).toBe(CONNECT_REDIRECT_URI);
});

test("an approval link works once and only before it expires", () => {
  expect(approvalLinkProblem({ expires_at: future, completed_at: null }, now)).toBeNull();
  expect(approvalLinkProblem(null, now)).toContain("not recognised");
  expect(approvalLinkProblem({ expires_at: future, completed_at: "2026-12-13T11:00:00Z" }, now)).toContain("already used");
  expect(approvalLinkProblem({ expires_at: "2026-12-13T11:59:59Z", completed_at: null }, now)).toContain("expired");
});

test("payouts only switch to an account that can take cards and receive transfers", () => {
  expect(payoutSwitchProblem({ charges_enabled: true, capabilities: { transfers: "active" } })).toBeNull();
  expect(payoutSwitchProblem({ charges_enabled: false, capabilities: { transfers: "active" } })).toContain("card payments");
  expect(payoutSwitchProblem({ charges_enabled: true, capabilities: { transfers: "inactive" } })).toContain("transfers");
  expect(payoutSwitchProblem({ charges_enabled: true })).toContain("transfers");
});
