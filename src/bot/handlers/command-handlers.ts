import { randomUUID } from "node:crypto";

import type { ParsedCommand } from "../command-router.js";
import type { ChatSessionStore } from "../../sessions/chat-session-store.js";
import type { ToolRunner } from "../../mcp/tool-runner.js";
import { codeBlock, joinLines, truncateForTelegram } from "../../utils/text.js";

type SessionSummary = {
  sessionId: string;
  title: string;
  status: string;
};

type SessionsPayload = {
  sessions: SessionSummary[];
  activeSessionId?: string | null;
};

type SessionCreatePayload = {
  sessionId: string;
  title: string;
  status: string;
};

type ArtifactSummary = {
  artifactId: string;
  kind: string;
  title: string;
};

type ArtifactsPayload = {
  artifacts: ArtifactSummary[];
};

type ReadFilePayload = {
  path: string;
  sizeBytes: number;
  content: string;
};

type SearchMatch = {
  path: string;
  line: number;
  snippet: string;
};

type SearchPayload = {
  query: string;
  matches: SearchMatch[];
};

type ProcessPayload = {
  command: string[];
  exitCode: number | null;
  timedOut: boolean;
  truncated: boolean;
  stdout: string;
  stderr: string;
};

export type CommandHandlerContext = {
  chatId: number;
  toolRunner: ToolRunner;
  sessionStore: ChatSessionStore;
};

export async function handleParsedCommand(
  command: ParsedCommand,
  context: CommandHandlerContext,
): Promise<string> {
  switch (command.name) {
    case "start":
      return [
        "Bridge seguro entre Telegram y mcp-dev-core.",
        "Expone un subconjunto controlado de tools MCP por comandos cortos.",
        "No ejecuta comandos arbitrarios ni aplica cambios desde Telegram.",
        "Usa /help para ver las operaciones disponibles.",
      ].join("\n");
    case "help":
      return [
        "Comandos disponibles:",
        "/status",
        "/snapshot",
        "/sessions",
        "/newsession <titulo>",
        "/setsession <sessionId>",
        "/artifacts",
        "/readfile <ruta>",
        "/search <texto>",
        "/runtests",
        "/runlint",
      ].join("\n");
    case "status":
      return context.toolRunner.toTelegramMessage(await context.toolRunner.callTool("read_system_status"));
    case "snapshot":
      return context.toolRunner.toTelegramMessage(await context.toolRunner.callTool("read_state_snapshot"));
    case "sessions":
      return formatSessions(await context.toolRunner.callTool("list_sessions"), context);
    case "newsession":
      return createSession(command, context);
    case "setsession":
      return setSession(command, context);
    case "artifacts":
      return formatArtifacts(await context.toolRunner.callTool("list_artifacts", { limit: 10 }));
    case "readfile":
      return readFile(command, context);
    case "search":
      return searchCodebase(command, context);
    case "runtests":
      return runProcessTool("run_tests", context);
    case "runlint":
      return runProcessTool("run_linter", context);
  }
}

async function createSession(command: ParsedCommand, context: CommandHandlerContext): Promise<string> {
  if (!command.rawArgs) {
    return "Uso: /newsession <titulo>";
  }

  const result = await context.toolRunner.callTool("create_session", {
    title: command.rawArgs,
    setActive: true,
    metadata: {
      source: "telegram-mcp-bridge",
      chatId: String(context.chatId),
      correlationId: randomUUID(),
    },
  });
  const data = context.toolRunner.extractStructuredData<SessionCreatePayload>(result);

  if (!data) {
    return context.toolRunner.toTelegramMessage(result);
  }

  await context.sessionStore.setSession(context.chatId, data.sessionId, data.title);

  return [
    "Sesion creada y asociada al chat.",
    `sessionId: ${data.sessionId}`,
    `title: ${data.title}`,
    `status: ${data.status}`,
  ].join("\n");
}

async function setSession(command: ParsedCommand, context: CommandHandlerContext): Promise<string> {
  const sessionId = command.args[0];

  if (!sessionId) {
    return "Uso: /setsession <sessionId>";
  }

  const result = await context.toolRunner.callTool("list_sessions", {
    limit: 100,
  });
  const data = context.toolRunner.extractStructuredData<SessionsPayload>(result);

  if (!data) {
    return context.toolRunner.toTelegramMessage(result);
  }

  const selected = data.sessions.find((session) => session.sessionId === sessionId);

  if (!selected) {
    return `No existe una sesion visible con id ${sessionId}.`;
  }

  await context.sessionStore.setSession(context.chatId, selected.sessionId, selected.title);
  return `Sesion asociada al chat: ${selected.sessionId} (${selected.title})`;
}

function formatSessions(result: Awaited<ReturnType<ToolRunner["callTool"]>>, context: CommandHandlerContext): string {
  const data = context.toolRunner.extractStructuredData<SessionsPayload>(result);

  if (!data) {
    return context.toolRunner.toTelegramMessage(result);
  }

  const currentChatSession = context.sessionStore.getSession(context.chatId);
  const lines = data.sessions.length === 0
    ? ["No hay sesiones disponibles."]
    : data.sessions.slice(0, 10).map((session) => `${session.sessionId} | ${session.status} | ${session.title}`);

  return joinLines([
    currentChatSession ? `Sesion asociada a este chat: ${currentChatSession.sessionId}` : "Este chat no tiene sesion asociada.",
    data.activeSessionId ? `Sesion activa en MCP: ${data.activeSessionId}` : "MCP no reporta sesion activa.",
    "",
    ...lines,
  ]);
}

function formatArtifacts(result: Awaited<ReturnType<ToolRunner["callTool"]>>): string {
  const data = (result.structuredContent &&
    typeof result.structuredContent === "object" &&
    "ok" in result.structuredContent &&
    result.structuredContent.ok === true &&
    "data" in result.structuredContent
    ? result.structuredContent.data
    : null) as ArtifactsPayload | null;

  if (!data) {
    return truncateForTelegram(result.content.map((entry) => ("text" in entry ? entry.text : "")).join("\n"));
  }

  if (data.artifacts.length === 0) {
    return "No hay artifacts disponibles.";
  }

  return truncateForTelegram(
    data.artifacts
      .slice(0, 10)
      .map((artifact) => `${artifact.artifactId} | ${artifact.kind} | ${artifact.title}`)
      .join("\n"),
  );
}

async function readFile(command: ParsedCommand, context: CommandHandlerContext): Promise<string> {
  if (!command.rawArgs) {
    return "Uso: /readfile <ruta>";
  }

  const result = await context.toolRunner.callTool("read_file", {
    path: command.rawArgs,
  });
  const data = context.toolRunner.extractStructuredData<ReadFilePayload>(result);

  if (!data) {
    return context.toolRunner.toTelegramMessage(result);
  }

  return truncateForTelegram(
    joinLines([
      `${data.path} (${data.sizeBytes} bytes)`,
      "",
      codeBlock(data.content),
    ]),
  );
}

async function searchCodebase(command: ParsedCommand, context: CommandHandlerContext): Promise<string> {
  if (!command.rawArgs) {
    return "Uso: /search <texto>";
  }

  const result = await context.toolRunner.callTool("search_codebase", {
    query: command.rawArgs,
    maxResults: 10,
  });
  const data = context.toolRunner.extractStructuredData<SearchPayload>(result);

  if (!data) {
    return context.toolRunner.toTelegramMessage(result);
  }

  if (data.matches.length === 0) {
    return `Sin resultados para "${data.query}".`;
  }

  return truncateForTelegram(
    data.matches
      .slice(0, 10)
      .map((match) => `${match.path}:${match.line}\n${match.snippet}`)
      .join("\n\n"),
  );
}

async function runProcessTool(toolName: "run_tests" | "run_linter", context: CommandHandlerContext): Promise<string> {
  const result = await context.toolRunner.callTool(toolName);
  const data = context.toolRunner.extractStructuredData<ProcessPayload>(result);

  if (!data) {
    return context.toolRunner.toTelegramMessage(result);
  }

  return truncateForTelegram(
    joinLines([
      `command: ${data.command.join(" ")}`,
      `exitCode: ${data.exitCode ?? "null"}`,
      `timedOut: ${String(data.timedOut)}`,
      `truncated: ${String(data.truncated)}`,
      data.stdout ? "" : undefined,
      data.stdout ? `stdout:\n${data.stdout}` : undefined,
      data.stderr ? "" : undefined,
      data.stderr ? `stderr:\n${data.stderr}` : undefined,
    ]),
  );
}
