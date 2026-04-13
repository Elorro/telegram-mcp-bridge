import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

type ClientToolResult = Awaited<ReturnType<Client["callTool"]>>;
type ClientListToolsResult = Awaited<ReturnType<Client["listTools"]>>;

export type ToolCallResult = Extract<ClientToolResult, { content: unknown }>;
export type ToolDefinition = ClientListToolsResult["tools"][number];

export class McpBridgeClient {
  readonly #command: string;
  readonly #args: string[];
  readonly #client: Client;
  #transport?: StdioClientTransport;
  #connected = false;
  #connectPromise?: Promise<void>;

  constructor(options: {
    command: string;
    args: string[];
  }) {
    this.#command = options.command;
    this.#args = options.args;
    this.#client = new Client({
      name: "telegram-mcp-bridge",
      version: "0.1.0",
    });
  }

  async ensureConnected(): Promise<void> {
    if (this.#connected) {
      return;
    }

    if (this.#connectPromise) {
      await this.#connectPromise;
      return;
    }

    this.#connectPromise = this.#connect();
    await this.#connectPromise;
    this.#connectPromise = undefined;
  }

  async listTools(): Promise<ToolDefinition[]> {
    await this.ensureConnected();
    const result = await this.#client.listTools();
    return result.tools;
  }

  async callTool(name: string, args: Record<string, unknown>): Promise<ToolCallResult> {
    await this.ensureConnected();
    const result = await this.#client.callTool({
      name,
      arguments: args,
    });

    if (!("content" in result)) {
      throw new Error(`Tool "${name}" devolvio un resultado no compatible con este bridge.`);
    }

    return result;
  }

  async close(): Promise<void> {
    this.#connected = false;
    this.#connectPromise = undefined;

    if (this.#transport) {
      await this.#transport.close();
      this.#transport = undefined;
    }

    await this.#client.close();
  }

  async #connect(): Promise<void> {
    const transport = new StdioClientTransport({
      command: this.#command,
      args: this.#args,
      stderr: "pipe",
    });

    transport.onclose = () => {
      this.#connected = false;
      this.#transport = undefined;
    };

    transport.onerror = () => {
      this.#connected = false;
    };

    await this.#client.connect(transport);
    this.#transport = transport;
    this.#connected = true;
  }
}
