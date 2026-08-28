import { buildApp } from "./app.js";
import { loadConfig } from "./config.js";
import { PostgresStore } from "./postgres-store.js";

const config = loadConfig();
const store = new PostgresStore(config.databaseUrl, config.staleAfterSeconds);
const app = buildApp(config, store);

const shutdown = async () => {
  await app.close();
};
process.once("SIGINT", () => void shutdown());
process.once("SIGTERM", () => void shutdown());

app.listen({ host: config.host, port: config.port }).catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.stack : "Server failed"}\n`);
  process.exitCode = 1;
});
