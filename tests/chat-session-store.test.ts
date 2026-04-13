import { mkdtemp, readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { ChatSessionStore } from "../src/sessions/chat-session-store.js";

describe("ChatSessionStore", () => {
  it("guarda y recarga sesiones si la persistencia esta habilitada", async () => {
    const stateDir = await mkdtemp(path.join(os.tmpdir(), "telegram-mcp-bridge-"));
    const firstStore = new ChatSessionStore({
      persistenceEnabled: true,
      stateDir,
    });

    await firstStore.initialize();
    await firstStore.setSession(100, "session-1", "Demo");

    const file = await readFile(path.join(stateDir, "chat-sessions.json"), "utf8");
    expect(file).toContain("session-1");

    const secondStore = new ChatSessionStore({
      persistenceEnabled: true,
      stateDir,
    });
    await secondStore.initialize();

    expect(secondStore.getSession(100)?.sessionId).toBe("session-1");
  });
});
