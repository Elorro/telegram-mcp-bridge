export const SUPPORTED_COMMANDS = [
  "start",
  "help",
  "status",
  "snapshot",
  "sessions",
  "newsession",
  "setsession",
  "artifacts",
  "readfile",
  "search",
  "runtests",
  "runlint",
] as const;

export type SupportedCommand = (typeof SUPPORTED_COMMANDS)[number];

export type ParsedCommand = {
  name: SupportedCommand;
  args: string[];
  rawArgs: string;
};

function isSupportedCommand(command: string): command is SupportedCommand {
  return (SUPPORTED_COMMANDS as readonly string[]).includes(command);
}

export function parseCommand(text: string): ParsedCommand | null {
  const trimmed = text.trim();

  if (!trimmed.startsWith("/")) {
    return null;
  }

  const [head, ...rest] = trimmed.slice(1).split(/\s+/);

  if (!head) {
    return null;
  }

  const command = head.split("@")[0]?.toLowerCase();

  if (!command || !isSupportedCommand(command)) {
    return null;
  }

  const rawArgs = rest.join(" ").trim();

  return {
    name: command,
    args: rawArgs ? rawArgs.split(/\s+/) : [],
    rawArgs,
  };
}
