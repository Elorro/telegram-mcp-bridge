import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

export type ChatSessionRecord = {
  chatId: number;
  sessionId: string;
  title?: string;
  updatedAt: string;
};

type PersistedStore = {
  sessions: ChatSessionRecord[];
};

export class ChatSessionStore {
  readonly #persistenceEnabled: boolean;
  readonly #stateFilePath: string;
  readonly #sessions = new Map<number, ChatSessionRecord>();

  constructor(options: { persistenceEnabled: boolean; stateDir: string }) {
    this.#persistenceEnabled = options.persistenceEnabled;
    this.#stateFilePath = path.join(options.stateDir, "chat-sessions.json");
  }

  async initialize(): Promise<void> {
    if (!this.#persistenceEnabled) {
      return;
    }

    try {
      const raw = await readFile(this.#stateFilePath, "utf8");
      const parsed = JSON.parse(raw) as PersistedStore;

      for (const session of parsed.sessions ?? []) {
        this.#sessions.set(session.chatId, session);
      }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
        throw error;
      }
    }
  }

  getSession(chatId: number): ChatSessionRecord | undefined {
    return this.#sessions.get(chatId);
  }

  listSessions(): ChatSessionRecord[] {
    return Array.from(this.#sessions.values()).sort((left, right) => left.chatId - right.chatId);
  }

  async setSession(chatId: number, sessionId: string, title?: string): Promise<void> {
    this.#sessions.set(chatId, {
      chatId,
      sessionId,
      ...(title ? { title } : {}),
      updatedAt: new Date().toISOString(),
    });
    await this.#persist();
  }

  async clearSession(chatId: number): Promise<void> {
    this.#sessions.delete(chatId);
    await this.#persist();
  }

  async #persist(): Promise<void> {
    if (!this.#persistenceEnabled) {
      return;
    }

    await mkdir(path.dirname(this.#stateFilePath), { recursive: true });
    const payload: PersistedStore = {
      sessions: this.listSessions(),
    };

    await writeFile(this.#stateFilePath, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
  }
}
