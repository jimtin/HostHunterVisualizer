import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { defaultMigrationsDirectory } from "./migrate.js";

describe("migration discovery", () => {
  it("resolves the repository migration directory independent of cwd", () => {
    expect(existsSync(`${defaultMigrationsDirectory}/001_initial.sql`)).toBe(true);
  });
});
