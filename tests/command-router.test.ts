import { describe, expect, it } from "vitest";

import { parseCommand } from "../src/bot/command-router.js";

describe("parseCommand", () => {
  it("parsea comando con argumentos", () => {
    expect(parseCommand("/readfile src/index.ts")).toEqual({
      name: "readfile",
      args: ["src/index.ts"],
      rawArgs: "src/index.ts",
    });
  });

  it("soporta comandos con bot username", () => {
    expect(parseCommand("/status@bridge_bot")).toEqual({
      name: "status",
      args: [],
      rawArgs: "",
    });
  });

  it("retorna null para texto libre", () => {
    expect(parseCommand("hola")).toBeNull();
  });
});
