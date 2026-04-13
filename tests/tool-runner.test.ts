import { describe, expect, it, vi } from "vitest";

import { ToolRunner } from "../src/mcp/tool-runner.js";
import { AccessControl } from "../src/security/access-control.js";

describe("ToolRunner", () => {
  it("extrae contenido estructurado del resultado MCP", async () => {
    const client = {
      callTool: vi.fn().mockResolvedValue({
        content: [{ type: "text", text: "ok" }],
        structuredContent: {
          ok: true,
          data: {
            sessionId: "abc",
          },
        },
      }),
      listTools: vi.fn().mockResolvedValue([]),
    };
    const runner = new ToolRunner({
      client,
      accessControl: new AccessControl({
        allowedChatIds: [1],
        defaultExecutionMode: "normal",
      }),
    });

    const result = await runner.callTool("create_session", { title: "Test" });
    expect(runner.extractStructuredData<{ sessionId: string }>(result)?.sessionId).toBe("abc");
  });
});
