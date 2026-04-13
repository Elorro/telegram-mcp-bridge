import { config as loadDotenv } from "dotenv";
import { z } from "zod";

loadDotenv();

const executionModeSchema = z.enum(["safe", "normal", "trusted"]);

const envSchema = z.object({
  TELEGRAM_BOT_TOKEN: z.string().trim().min(1),
  TELEGRAM_ALLOWED_CHAT_IDS: z
    .string()
    .trim()
    .min(1)
    .transform((value, context) => {
      const ids = value
        .split(",")
        .map((entry) => entry.trim())
        .filter(Boolean)
        .map((entry) => {
          const parsed = Number.parseInt(entry, 10);

          if (Number.isNaN(parsed)) {
            context.addIssue({
              code: z.ZodIssueCode.custom,
              message: `Invalid TELEGRAM_ALLOWED_CHAT_IDS entry: ${entry}`,
            });
          }

          return parsed;
        });

      return Array.from(new Set(ids.filter((id) => Number.isInteger(id))));
    }),
  MCP_SERVER_COMMAND: z.string().trim().min(1),
  MCP_SERVER_ARGS: z.string().trim().min(2).transform((value, context) => {
    try {
      const parsed = JSON.parse(value) as unknown;

      if (!Array.isArray(parsed) || parsed.some((entry) => typeof entry !== "string")) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          message: "MCP_SERVER_ARGS must be a JSON array of strings.",
        });

        return z.NEVER;
      }

      return parsed;
    } catch {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "MCP_SERVER_ARGS must be valid JSON.",
      });

      return z.NEVER;
    }
  }),
  MCP_EXECUTION_MODE_DEFAULT: executionModeSchema.default("safe"),
  BRIDGE_PERSISTENCE_ENABLED: z
    .string()
    .trim()
    .optional()
    .default("false")
    .transform((value) => value.toLowerCase() === "true"),
  BRIDGE_STATE_DIR: z.string().trim().min(1).default(".bridge-state"),
});

export type ExecutionMode = z.infer<typeof executionModeSchema>;

export type AppConfig = {
  telegramBotToken: string;
  telegramAllowedChatIds: number[];
  mcpServerCommand: string;
  mcpServerArgs: string[];
  mcpExecutionModeDefault: ExecutionMode;
  bridgePersistenceEnabled: boolean;
  bridgeStateDir: string;
};

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = envSchema.parse(env);

  return {
    telegramBotToken: parsed.TELEGRAM_BOT_TOKEN,
    telegramAllowedChatIds: parsed.TELEGRAM_ALLOWED_CHAT_IDS,
    mcpServerCommand: parsed.MCP_SERVER_COMMAND,
    mcpServerArgs: parsed.MCP_SERVER_ARGS,
    mcpExecutionModeDefault: parsed.MCP_EXECUTION_MODE_DEFAULT,
    bridgePersistenceEnabled: parsed.BRIDGE_PERSISTENCE_ENABLED,
    bridgeStateDir: parsed.BRIDGE_STATE_DIR,
  };
}
