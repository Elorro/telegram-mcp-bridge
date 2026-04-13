import { describe, expect, it } from "vitest";

import { AccessControl } from "../src/security/access-control.js";

describe("AccessControl", () => {
  it("permite chats autorizados", () => {
    const access = new AccessControl({
      allowedChatIds: [123],
      defaultExecutionMode: "normal",
    });

    expect(() => access.assertChatAuthorized(123)).not.toThrow();
  });

  it("bloquea chats no autorizados", () => {
    const access = new AccessControl({
      allowedChatIds: [123],
      defaultExecutionMode: "normal",
    });

    expect(() => access.assertChatAuthorized(999)).toThrow("Chat no autorizado");
  });

  it("bloquea process tools en modo safe", () => {
    const access = new AccessControl({
      allowedChatIds: [123],
      defaultExecutionMode: "safe",
    });

    expect(() => access.assertToolAllowed("run_tests")).toThrow("MCP_EXECUTION_MODE_DEFAULT=safe");
  });
});
