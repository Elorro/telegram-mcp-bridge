import type { ToolCallResult } from "./mcp-client.js";
import type { McpBridgeClient } from "./mcp-client.js";
import type { AccessControl } from "../security/access-control.js";
import { truncateForTelegram } from "../utils/text.js";

export class ToolRunner {
  readonly #client: Pick<McpBridgeClient, "callTool" | "listTools">;
  readonly #accessControl: AccessControl;

  constructor(options: {
    client: Pick<McpBridgeClient, "callTool" | "listTools">;
    accessControl: AccessControl;
  }) {
    this.#client = options.client;
    this.#accessControl = options.accessControl;
  }

  async listAvailableTools(): Promise<string[]> {
    const tools = await this.#client.listTools();
    return tools.map((tool) => tool.name).sort();
  }

  async callTool(name: string, args: Record<string, unknown> = {}): Promise<ToolCallResult> {
    this.#accessControl.assertToolAllowed(name);
    return this.#client.callTool(name, args);
  }

  extractText(result: ToolCallResult): string {
    const parts = result.content.flatMap((item) => {
      if (item.type === "text") {
        return item.text;
      }

      if (item.type === "resource" && "text" in item.resource) {
        return item.resource.text;
      }

      return [];
    });

    return parts.join("\n").trim();
  }

  extractStructuredData<T>(result: ToolCallResult): T | null {
    const payload = result.structuredContent;

    if (!payload || typeof payload !== "object") {
      return null;
    }

    if ("ok" in payload && payload.ok === true && "data" in payload) {
      return payload.data as T;
    }

    return null;
  }

  extractErrorMessage(result: ToolCallResult): string | null {
    const payload = result.structuredContent;

    if (payload && typeof payload === "object" && "ok" in payload && payload.ok === false) {
      const error = "error" in payload ? payload.error : undefined;

      if (error && typeof error === "object" && "message" in error && typeof error.message === "string") {
        return error.message;
      }
    }

    if (result.isError) {
      return this.extractText(result) || "La tool devolvio un error sin detalle textual.";
    }

    return null;
  }

  toTelegramMessage(result: ToolCallResult, fallback = "Operacion completada."): string {
    const errorMessage = this.extractErrorMessage(result);

    if (errorMessage) {
      return truncateForTelegram(`Error: ${errorMessage}`);
    }

    const text = this.extractText(result);

    if (text) {
      return truncateForTelegram(text);
    }

    return fallback;
  }
}
