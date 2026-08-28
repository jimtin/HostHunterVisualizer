import { readFileSync } from "node:fs";

export interface Config {
  host: string;
  port: number;
  databaseUrl: string;
  producerToken: string;
  operatorPassword: string;
  sessionSecret: string;
  sessionTtlSeconds: number;
  staleAfterSeconds: number;
  cookieSecure: boolean;
  loginRateLimitMax: number;
  producerRateLimitMax: number;
  webDistDir?: string;
}

export function loadDatabaseUrl(env: NodeJS.ProcessEnv = process.env): string {
  const configured = env.DATABASE_URL?.trim();
  if (configured) return configured;
  const password = encodeURIComponent(secret("DATABASE_PASSWORD", env));
  return `postgresql://${encodeURIComponent(env.DATABASE_USER ?? "hosthunter")}:${password}@${env.DATABASE_HOST ?? "postgres"}:${env.DATABASE_PORT ?? "5432"}/${encodeURIComponent(env.DATABASE_NAME ?? "hosthunter_visualizer")}`;
}

function secret(name: string, env: NodeJS.ProcessEnv): string {
  const path = env[`${name}_FILE`];
  const value = path ? readFileSync(path, "utf8").trim() : env[name]?.trim();
  if (!value) throw new Error(`${name} or ${name}_FILE is required`);
  return value;
}

function positiveInteger(value: string | undefined, fallback: number, name: string): number {
  if (value === undefined) return fallback;
  const result = Number(value);
  if (!Number.isSafeInteger(result) || result <= 0)
    throw new Error(`${name} must be a positive integer`);
  return result;
}

function booleanValue(value: string | undefined, fallback: boolean, name: string): boolean {
  if (value === undefined) return fallback;
  if (value === "true") return true;
  if (value === "false") return false;
  throw new Error(`${name} must be true or false`);
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  return {
    host: env.HOST ?? "0.0.0.0",
    port: positiveInteger(env.PORT, 3000, "PORT"),
    databaseUrl: loadDatabaseUrl(env),
    producerToken: secret("PRODUCER_TOKEN", env),
    operatorPassword: secret("OPERATOR_PASSWORD", env),
    sessionSecret: secret("SESSION_SECRET", env),
    sessionTtlSeconds: positiveInteger(env.SESSION_TTL_SECONDS, 28_800, "SESSION_TTL_SECONDS"),
    staleAfterSeconds: positiveInteger(env.STALE_AFTER_SECONDS, 86_400, "STALE_AFTER_SECONDS"),
    cookieSecure: booleanValue(env.COOKIE_SECURE, false, "COOKIE_SECURE"),
    loginRateLimitMax: positiveInteger(env.LOGIN_RATE_LIMIT_MAX, 5, "LOGIN_RATE_LIMIT_MAX"),
    producerRateLimitMax: positiveInteger(
      env.PRODUCER_RATE_LIMIT_MAX,
      300,
      "PRODUCER_RATE_LIMIT_MAX",
    ),
    webDistDir: env.WEB_DIST_DIR,
  };
}
