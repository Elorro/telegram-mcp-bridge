const TELEGRAM_TEXT_LIMIT = 3500;

export function truncateForTelegram(value: string, maxLength = TELEGRAM_TEXT_LIMIT): string {
  if (value.length <= maxLength) {
    return value;
  }

  return `${value.slice(0, maxLength - 20)}\n\n[output truncado]`;
}

export function codeBlock(value: string): string {
  return `\`\`\`\n${value}\n\`\`\``;
}

export function joinLines(lines: Array<string | undefined | false>): string {
  return lines.filter((entry): entry is string => Boolean(entry)).join("\n");
}
