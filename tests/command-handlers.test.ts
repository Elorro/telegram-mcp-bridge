import { describe, expect, it, vi } from "vitest";

import { handleParsedCommand } from "../src/bot/handlers/command-handlers.js";
import { ChatSessionStore } from "../src/sessions/chat-session-store.js";

describe("command handlers", () => {
  it("crea sesion y guarda mapping por chat", async () => {
    const sessionStore = new ChatSessionStore({
      persistenceEnabled: false,
      stateDir: ".unused",
    });
    await sessionStore.initialize();

    const toolRunner = {
      callTool: vi.fn().mockResolvedValue({
        content: [{ type: "text", text: "created" }],
        structuredContent: {
          ok: true,
          data: {
            sessionId: "session-123",
            title: "Nueva sesion",
            status: "active",
          },
        },
      }),
      extractStructuredData: vi.fn((result) => result.structuredContent.data),
      toTelegramMessage: vi.fn(() => "fallback"),
    };

    const message = await handleParsedCommand(
      {
        name: "newsession",
        args: ["Nueva", "sesion"],
        rawArgs: "Nueva sesion",
      },
      {
        chatId: 77,
        toolRunner: toolRunner as never,
        sessionStore,
      },
    );

    expect(message).toContain("session-123");
    expect(sessionStore.getSession(77)?.sessionId).toBe("session-123");
  });

  it("valida uso de readfile sin ruta", async () => {
    const sessionStore = new ChatSessionStore({
      persistenceEnabled: false,
      stateDir: ".unused",
    });
    await sessionStore.initialize();

    const toolRunner = {
      callTool: vi.fn(),
      extractStructuredData: vi.fn(),
      toTelegramMessage: vi.fn(),
    };

    const message = await handleParsedCommand(
      {
        name: "readfile",
        args: [],
        rawArgs: "",
      },
      {
        chatId: 77,
        toolRunner: toolRunner as never,
        sessionStore,
      },
    );

    expect(message).toBe("Uso: /readfile <ruta>");
    expect(toolRunner.callTool).not.toHaveBeenCalled();
  });
});
