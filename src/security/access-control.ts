import type { ExecutionMode } from "../config/env.js";

export const BRIDGE_ALLOWED_TOOLS = [
  "read_system_status",
  "read_state_snapshot",
  "list_sessions",
  "create_session",
  "list_artifacts",
  "read_file",
  "search_codebase",
  "run_tests",
  "run_linter",
] as const;

export type BridgeToolName = (typeof BRIDGE_ALLOWED_TOOLS)[number];

export class AccessControlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AccessControlError";
  }
}

export class ToolPolicyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ToolPolicyError";
  }
}

export class AccessControl {
  readonly #allowedChatIds: Set<number>;
  readonly #toolAllowlist: Set<string>;
  readonly #defaultExecutionMode: ExecutionMode;

  constructor(options: {
    allowedChatIds: number[];
    toolAllowlist?: readonly string[];
    defaultExecutionMode: ExecutionMode;
  }) {
    this.#allowedChatIds = new Set(options.allowedChatIds);
    this.#toolAllowlist = new Set(options.toolAllowlist ?? BRIDGE_ALLOWED_TOOLS);
    this.#defaultExecutionMode = options.defaultExecutionMode;
  }

  assertChatAuthorized(chatId: number): void {
    if (!this.#allowedChatIds.has(chatId)) {
      throw new AccessControlError("Chat no autorizado para usar este bridge.");
    }
  }

  assertToolAllowed(toolName: string): void {
    if (!this.#toolAllowlist.has(toolName)) {
      throw new ToolPolicyError(`La tool "${toolName}" no esta expuesta por este bridge.`);
    }

    if (this.#defaultExecutionMode === "safe" && (toolName === "run_tests" || toolName === "run_linter")) {
      throw new ToolPolicyError(
        `La tool "${toolName}" esta bloqueada por policy local mientras MCP_EXECUTION_MODE_DEFAULT=safe.`,
      );
    }
  }

  getAllowedTools(): string[] {
    return Array.from(this.#toolAllowlist).sort();
  }
}
