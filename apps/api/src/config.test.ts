import { describe, expect, it } from "vitest";
import { loadConfig, loadDatabaseUrl } from "./config.js";

describe("configuration", () => {
  it("loads direct database and required runtime secrets", () => {
    const config = loadConfig({
      DATABASE_URL: "postgres://db",
      PRODUCER_TOKEN: "p",
      OPERATOR_PASSWORD: "o",
      SESSION_SECRET: "s",
      PORT: "3001",
    });
    expect(config).toMatchObject({
      databaseUrl: "postgres://db",
      port: 3001,
      producerToken: "p",
      cookieSecure: false,
    });
  });
  it("constructs a database URL independently for migrations", () => {
    expect(loadDatabaseUrl({ DATABASE_PASSWORD: "p@ss" })).toContain(
      "p%40ss@postgres:5432/hosthunter_visualizer",
    );
  });
  it("rejects missing secrets and invalid numeric values", () => {
    expect(() => loadConfig({ DATABASE_URL: "x" })).toThrow("PRODUCER_TOKEN");
    expect(() =>
      loadConfig({
        DATABASE_URL: "x",
        PRODUCER_TOKEN: "p",
        OPERATOR_PASSWORD: "o",
        SESSION_SECRET: "s",
        PORT: "0",
      }),
    ).toThrow("PORT");
    expect(() =>
      loadConfig({
        DATABASE_URL: "x",
        PRODUCER_TOKEN: "p",
        OPERATOR_PASSWORD: "o",
        SESSION_SECRET: "s",
        COOKIE_SECURE: "yes",
      }),
    ).toThrow("COOKIE_SECURE");
  });
});
