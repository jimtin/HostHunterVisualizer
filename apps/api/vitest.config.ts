import { resolve } from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  root: resolve(import.meta.dirname, "../.."),
  test: {
    environment: "node",
    include: ["apps/api/src/**/*.test.ts"],
    coverage: {
      provider: "v8",
      reporter: ["text", "json", "html"],
      reportsDirectory: "artifacts/coverage/api",
      thresholds: { statements: 90, branches: 90, functions: 90, lines: 90 },
      include: ["src/**/*.ts"],
      exclude: [
        "apps/api/src/server.ts",
        "apps/api/src/postgres-store.ts",
        "apps/api/src/migrate.ts",
        "apps/api/src/types.ts",
      ],
    },
  },
});
