import { Bot, type Context } from "grammy";

import { parseCommand } from "./command-router.js";
import { handleParsedCommand } from "./handlers/command-handlers.js";
import type { AccessControl } from "../security/access-control.js";
import type { ChatSessionStore } from "../sessions/chat-session-store.js";
import type { ToolRunner } from "../mcp/tool-runner.js";

export type TelegramBridgeBot = {
  start: () => Promise<void>;
  stop: () => void;
};

export function createTelegramBot(options: {
  token: string;
  accessControl: AccessControl;
  toolRunner: ToolRunner;
  sessionStore: ChatSessionStore;
}): TelegramBridgeBot {
  const bot = new Bot(options.token);

  bot.on("message:text", async (ctx) => {
    const chatId = Number(ctx.chat.id);

    try {
      options.accessControl.assertChatAuthorized(chatId);
    } catch (error) {
      await reply(ctx, error instanceof Error ? error.message : "Acceso denegado.");
      return;
    }

    const messageText = ctx.message.text;
    const command = parseCommand(messageText);

    if (!command) {
      await reply(
        ctx,
        "Este bridge solo acepta comandos explicitamente soportados. Usa /help para ver la lista.",
      );
      return;
    }

    try {
      const message = await handleParsedCommand(command, {
        chatId,
        toolRunner: options.toolRunner,
        sessionStore: options.sessionStore,
      });
      await reply(ctx, message);
    } catch (error) {
      await reply(ctx, formatError(error));
    }
  });

  return {
    async start() {
      await bot.start();
    },
    stop() {
      bot.stop();
    },
  };
}

async function reply(ctx: Context, text: string): Promise<void> {
  await ctx.reply(text, {
    disable_web_page_preview: true,
  });
}

function formatError(error: unknown): string {
  if (error instanceof Error) {
    return `Error: ${error.message}`;
  }

  return "Error: fallo interno del bridge.";
}
