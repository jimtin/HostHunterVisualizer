import { randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import cookie from "@fastify/cookie";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import fastifyStatic from "@fastify/static";
import type { ValidateFunction } from "ajv";
import Fastify, { type FastifyReply, type FastifyRequest } from "fastify";
import type { Config } from "./config.js";
import { defaultForensicEventRegistry } from "./forensic-event-registry.js";
import { createSessionToken, safeEqual, sha256 } from "./security.js";
import {
  InactiveRun,
  type Observation,
  type ProcessStartEvent,
  type RunRequest,
  StaleRun,
  type Store,
  StoreConflict,
} from "./types.js";

const RAW_BODY = Symbol("rawBody");
const JSON_LIMIT = 262_144;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const ENDPOINT_ID = /^hh_[a-z2-7]{52}$/;
const DIGEST = /^[0-9a-f]{64}$/;
const require = createRequire(import.meta.url);
const Ajv2020 = require("ajv/dist/2020.js").default as typeof import("ajv/dist/2020.js").default;
const addFormats = require("ajv-formats").default as typeof import("ajv-formats").default;

type BodyWithRaw = Record<string, unknown> & { [RAW_BODY]?: Buffer };

function compileSchema(name: string): ValidateFunction {
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  addFormats(ajv);
  const schemaDirectory = resolve(
    fileURLToPath(new URL("../../../CIM_Specification/schemas/", import.meta.url)),
  );
  const path = resolve(schemaDirectory, name);
  return ajv.compile(JSON.parse(readFileSync(path, "utf8")));
}

function problem(
  reply: FastifyReply,
  status: number,
  code: string,
  title: string,
  detail?: string,
) {
  return reply
    .type("application/problem+json")
    .code(status)
    .send({
      type: `urn:hosthunter:problem:${code}`,
      title,
      status,
      code,
      correlation_id: randomUUID(),
      ...(detail ? { detail: detail.slice(0, 512) } : {}),
    });
}

function bearer(request: FastifyRequest): string {
  const value = request.headers.authorization ?? "";
  return value.startsWith("Bearer ") ? value.slice(7) : "";
}

export function buildApp(config: Config, store: Store) {
  const app = Fastify({ logger: false, bodyLimit: JSON_LIMIT });
  const validateRun = compileSchema("collection-run.v1.schema.json");
  const validateObservation = compileSchema("host-details-observation.v1.schema.json");
  const forensicEvents = defaultForensicEventRegistry();

  app.register(cookie);
  app.register(helmet, {
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", "data:"],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        frameAncestors: ["'none'"],
        formAction: ["'self'"],
        upgradeInsecureRequests: config.cookieSecure ? [] : null,
      },
    },
    crossOriginEmbedderPolicy: false,
    strictTransportSecurity: config.cookieSecure,
  });
  app.register(rateLimit, {
    global: false,
  });
  app.addHook("onSend", async (request, reply, payload) => {
    if (request.url.startsWith("/api/v1/")) reply.header("Cache-Control", "no-store");
    return payload;
  });
  app.addContentTypeParser(
    "application/json",
    { parseAs: "buffer", bodyLimit: JSON_LIMIT },
    (_request, body, done) => {
      try {
        const parsed = JSON.parse(body.toString("utf8")) as BodyWithRaw;
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
          throw new Error("JSON body must be an object");
        Object.defineProperty(parsed, RAW_BODY, { value: body, enumerable: false });
        done(null, parsed);
      } catch (error) {
        done(error as Error);
      }
    },
  );

  app.setErrorHandler((error, _request, reply) => {
    const status = (error as { statusCode?: number }).statusCode;
    if (status === 413) return problem(reply, 413, "payload_too_large", "Payload too large");
    if (error instanceof SyntaxError || (status && status < 500))
      return problem(reply, 400, "malformed_request", "Malformed request");
    return problem(reply, 503, "persistence_unavailable", "Service unavailable");
  });

  const producerAuth = async (request: FastifyRequest, reply: FastifyReply) => {
    if (!safeEqual(bearer(request), config.producerToken))
      return problem(reply, 401, "unauthorized", "Producer authentication required");
  };

  const bounded = (bucket: string, max: number) => {
    const attempts = new Map<string, { count: number; resetAt: number }>();
    return async (request: FastifyRequest, reply: FastifyReply) => {
      const now = Date.now();
      const key = `${bucket}:${request.ip}`;
      const current = attempts.get(key);
      const state =
        !current || current.resetAt <= now ? { count: 0, resetAt: now + 60_000 } : current;
      if (state.count >= max) {
        reply.header("Retry-After", Math.max(1, Math.ceil((state.resetAt - now) / 1000)));
        return problem(reply, 429, "capacity_exhausted", "Request capacity exhausted");
      }
      state.count += 1;
      attempts.set(key, state);
    };
  };
  const producerLimit = bounded("producer", config.producerRateLimitMax);
  const loginLimit = bounded("login", config.loginRateLimitMax);

  const rawAndDigest = (
    request: FastifyRequest,
    reply: FastifyReply,
  ): { raw: Buffer; digest: string } | undefined => {
    const raw = (request.body as BodyWithRaw | undefined)?.[RAW_BODY];
    const header = request.headers["x-hosthunter-content-sha256"];
    if (!raw || typeof header !== "string" || !DIGEST.test(header)) {
      problem(reply, 400, "malformed_request", "A valid content digest header is required");
      return undefined;
    }
    const actual = sha256(raw);
    if (!safeEqual(actual, header)) {
      problem(reply, 400, "digest_mismatch", "Content digest does not match request bytes");
      return undefined;
    }
    return { raw, digest: actual };
  };

  const authenticated = async (request: FastifyRequest): Promise<boolean> => {
    const token = request.cookies.hh_operator;
    return Boolean(token && (await store.sessionExists(sha256(token))));
  };
  const operatorAuth = async (request: FastifyRequest, reply: FastifyReply) => {
    if (!(await authenticated(request)))
      return problem(reply, 401, "unauthorized", "Operator authentication required");
  };

  app.get("/health/live", async () => ({ status: "ok" }));
  app.get("/health/ready", async (_request, reply) =>
    (await store.ready()) ? { status: "ready" } : reply.code(503).send({ status: "unavailable" }),
  );

  app.get("/api/v1/producer/status", { preHandler: [producerLimit, producerAuth] }, async () =>
    store.producerStatus(),
  );

  app.put<{ Params: { collection_run_id: string }; Body: RunRequest }>(
    "/api/v1/collection-runs/:collection_run_id",
    { preHandler: [producerLimit, producerAuth] },
    async (request, reply) => {
      const signed = rawAndDigest(request, reply);
      if (!signed) return;
      if (!UUID.test(request.params.collection_run_id) || !validateRun(request.body))
        return problem(
          reply,
          422,
          "schema_invalid",
          "Collection run payload is invalid",
          validateRun.errors?.[0]?.message,
        );
      if (request.params.collection_run_id !== request.body.collection_run_id)
        return problem(reply, 400, "identity_mismatch", "Path and body collection run IDs differ");
      try {
        const receipt = await store.activateRun(request.body, signed.raw, signed.digest);
        return reply.code(receipt.status === "activated" ? 201 : 200).send(receipt);
      } catch (error) {
        if (error instanceof StoreConflict)
          return problem(reply, 409, "idempotency_conflict", "Collection run identity conflict");
        if (error instanceof StaleRun)
          return problem(reply, 409, "stale_collection_run", "Collection run is stale");
        throw error;
      }
    },
  );

  app.put<{ Params: { collection_run_id: string; event_id: string }; Body: Observation }>(
    "/api/v1/collection-runs/:collection_run_id/host-observations/:event_id",
    { preHandler: [producerLimit, producerAuth] },
    async (request, reply) => {
      const signed = rawAndDigest(request, reply);
      if (!signed) return;
      if (
        !UUID.test(request.params.collection_run_id) ||
        !UUID.test(request.params.event_id) ||
        !validateObservation(request.body)
      )
        return problem(
          reply,
          422,
          "schema_invalid",
          "Host observation payload is invalid",
          validateObservation.errors?.[0]?.message,
        );
      if (
        request.params.collection_run_id !== request.body.hosthunter.collection_run.id ||
        request.params.event_id !== request.body.event.id
      )
        return problem(reply, 400, "identity_mismatch", "Path and body identities differ");
      try {
        const receipt = await store.ingestObservation(request.body, signed.raw, signed.digest);
        return reply.code(receipt.status === "created" ? 201 : 200).send(receipt);
      } catch (error) {
        if (error instanceof StoreConflict)
          return problem(reply, 409, "idempotency_conflict", "Observation identity conflict");
        if (error instanceof InactiveRun)
          return problem(reply, 409, "inactive_collection_run", "Collection run is not active");
        throw error;
      }
    },
  );

  app.put<{ Params: { collection_run_id: string; event_id: string }; Body: ProcessStartEvent }>(
    "/api/v1/collection-runs/:collection_run_id/events/:event_id",
    { preHandler: [producerLimit, producerAuth] },
    async (request, reply) => {
      const signed = rawAndDigest(request, reply);
      if (!signed) return;
      const validation = forensicEvents.validate(request.body);
      if (
        !UUID.test(request.params.collection_run_id) ||
        !UUID.test(request.params.event_id) ||
        !validation.ok
      )
        return problem(
          reply,
          422,
          validation.ok ? "schema_invalid" : validation.code,
          "Forensic event payload is invalid",
          validation.ok ? undefined : validation.errors?.[0]?.message,
        );
      if (
        request.params.collection_run_id !== request.body.hosthunter.collection_run.id ||
        request.params.event_id !== request.body.event.id
      )
        return problem(reply, 400, "identity_mismatch", "Path and body identities differ");
      try {
        const receipt = await store.ingestForensicEvent(
          validation.event,
          signed.raw,
          signed.digest,
        );
        void store.processPendingEvents().catch(() => undefined);
        return reply.code(receipt.status === "created" ? 201 : 200).send(receipt);
      } catch (error) {
        if (error instanceof StoreConflict)
          return problem(reply, 409, "idempotency_conflict", "Forensic event identity conflict");
        if (error instanceof InactiveRun)
          return problem(reply, 409, "inactive_collection_run", "Collection run is not active");
        throw error;
      }
    },
  );

  app.post<{ Body: { password?: unknown } }>(
    "/api/v1/operator/session",
    { preHandler: loginLimit },
    async (request, reply) => {
      if (
        typeof request.body?.password !== "string" ||
        !safeEqual(request.body.password, config.operatorPassword)
      )
        return problem(reply, 401, "unauthorized", "Invalid operator password");
      const session = createSessionToken(config.sessionSecret);
      const expiresAt = new Date(Date.now() + config.sessionTtlSeconds * 1000);
      await store.createSession(session.tokenHash, expiresAt);
      reply.setCookie("hh_operator", session.token, {
        httpOnly: true,
        sameSite: "strict",
        secure: config.cookieSecure,
        path: "/",
        expires: expiresAt,
      });
      return { authenticated: true };
    },
  );
  app.get("/api/v1/operator/session", async (request) => ({
    authenticated: await authenticated(request),
  }));
  app.delete("/api/v1/operator/session", async (request, reply) => {
    const token = request.cookies.hh_operator;
    if (token) await store.deleteSession(sha256(token));
    reply.clearCookie("hh_operator", {
      path: "/",
      sameSite: "strict",
      secure: config.cookieSecure,
    });
    return reply.code(204).send();
  });

  app.get("/api/v1/investigation", { preHandler: operatorAuth }, async () => store.investigation());
  app.get<{ Params: { endpoint_id: string } }>(
    "/api/v1/investigation/hosts/:endpoint_id",
    { preHandler: operatorAuth },
    async (request, reply) => {
      if (!ENDPOINT_ID.test(request.params.endpoint_id))
        return problem(reply, 404, "not_found", "Host not found");
      const host = await store.hostDetail(request.params.endpoint_id);
      return host ? { host } : problem(reply, 404, "not_found", "Host not found");
    },
  );
  app.get<{
    Params: { endpoint_id: string };
    Querystring: { limit?: string; search?: string; from?: string; to?: string };
  }>(
    "/api/v1/investigation/hosts/:endpoint_id/processes",
    { preHandler: operatorAuth },
    async (request, reply) => {
      if (!ENDPOINT_ID.test(request.params.endpoint_id))
        return problem(reply, 404, "not_found", "Host not found");
      const limit = request.query.limit === undefined ? 200 : Number(request.query.limit);
      if (
        !Number.isInteger(limit) ||
        limit < 1 ||
        limit > 500 ||
        (request.query.search?.length ?? 0) > 256
      )
        return problem(reply, 400, "malformed_request", "Process query is invalid");
      for (const value of [request.query.from, request.query.to]) {
        if (value !== undefined && Number.isNaN(Date.parse(value)))
          return problem(reply, 400, "malformed_request", "Process time bound is invalid");
      }
      return store.processWindow(request.params.endpoint_id, {
        limit,
        ...(request.query.search ? { search: request.query.search } : {}),
        ...(request.query.from ? { from: request.query.from } : {}),
        ...(request.query.to ? { to: request.query.to } : {}),
      });
    },
  );
  app.get("/api/v1/investigation/events", { preHandler: operatorAuth }, async (request, reply) => {
    const rawLastId = request.headers["last-event-id"];
    let revision = typeof rawLastId === "string" && /^\d+$/.test(rawLastId) ? Number(rawLastId) : 0;
    reply.hijack();
    reply.raw.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });
    const emit = async () => {
      if (!(await authenticated(request))) {
        reply.raw.end();
        return;
      }
      for (const event of await store.revisionEvents(revision)) {
        revision = event.revision;
        reply.raw.write(
          `id: ${event.revision}\nevent: revision\ndata: ${JSON.stringify(event)}\n\n`,
        );
      }
    };
    await emit();
    const poll = setInterval(() => void emit().catch(() => reply.raw.end()), 1_000);
    const heartbeat = setInterval(() => reply.raw.write(": heartbeat\n\n"), 15_000);
    request.raw.on("close", () => {
      clearInterval(poll);
      clearInterval(heartbeat);
    });
  });

  if (config.webDistDir && existsSync(config.webDistDir)) {
    app.register(fastifyStatic, { root: config.webDistDir, wildcard: false });
    app.get("/*", async (_request, reply) => reply.sendFile("index.html"));
  }
  const processorPoll = setInterval(
    () => void store.processPendingEvents().catch(() => undefined),
    1_000,
  );
  processorPoll.unref();
  app.addHook("onClose", async () => {
    clearInterval(processorPoll);
    await store.close();
  });
  return app;
}
