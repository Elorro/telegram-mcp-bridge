import { createTelegramBot } from "./bot/telegram-bot.js";
import { loadConfig } from "./config/env.js";
import { McpBridgeClient } from "./mcp/mcp-client.js";
import { ToolRunner } from "./mcp/tool-runner.js";
import { AccessControl } from "./security/access-control.js";
import { ChatSessionStore } from "./sessions/chat-session-store.js";

async function main(): Promise<void> {
  const config = loadConfig();
  const accessControl = new AccessControl({
    allowedChatIds: config.telegramAllowedChatIds,
    defaultExecutionMode: config.mcpExecutionModeDefault,
  });
  const sessionStore = new ChatSessionStore({
    persistenceEnabled: config.bridgePersistenceEnabled,
    stateDir: config.bridgeStateDir,
  });
  await sessionStore.initialize();

  const mcpClient = new McpBridgeClient({
    command: config.mcpServerCommand,
    args: config.mcpServerArgs,
  });
  const toolRunner = new ToolRunner({
    client: mcpClient,
    accessControl,
  });

  await mcpClient.ensureConnected();
  const bot = createTelegramBot({
    token: config.telegramBotToken,
    accessControl,
    toolRunner,
    sessionStore,
  });

  const shutdown = async (): Promise<void> => {
    bot.stop();
    await mcpClient.close();
    process.exit(0);
  };

  process.once("SIGINT", () => {
    void shutdown();
  });
  process.once("SIGTERM", () => {
    void shutdown();
  });

  await bot.start();
}

void main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
