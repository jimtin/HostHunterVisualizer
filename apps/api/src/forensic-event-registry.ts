import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { ErrorObject, ValidateFunction } from "ajv";
import type { ProcessStartEvent } from "./types.js";

const require = createRequire(import.meta.url);
const Ajv2020 = require("ajv/dist/2020.js").default as typeof import("ajv/dist/2020.js").default;
const addFormats = require("ajv-formats").default as typeof import("ajv-formats").default;

export type RegisteredForensicEvent = ProcessStartEvent;

export type ForensicValidationResult =
  | { ok: true; event: RegisteredForensicEvent }
  | { ok: false; code: "schema_invalid" | "schema_not_registered"; errors?: ErrorObject[] | null };

export class ForensicEventRegistry {
  private readonly validators: Map<string, ValidateFunction>;

  constructor(schemaDirectory: string) {
    const ajv = new Ajv2020({ allErrors: true, strict: false });
    addFormats(ajv);
    ajv.addSchema(
      JSON.parse(
        readFileSync(resolve(schemaDirectory, "forensic-event-envelope.v1.schema.json"), "utf8"),
      ),
    );
    this.validators = new Map([
      [
        "process.start/1.0.0",
        ajv.compile(
          JSON.parse(
            readFileSync(resolve(schemaDirectory, "process-start.v1.schema.json"), "utf8"),
          ),
        ),
      ],
    ]);
  }

  validate(value: unknown): ForensicValidationResult {
    const schema = (value as { hosthunter?: { schema?: { name?: unknown; version?: unknown } } })
      ?.hosthunter?.schema;
    const key =
      typeof schema?.name === "string" && typeof schema.version === "string"
        ? `${schema.name}/${schema.version}`
        : "";
    const validator = this.validators.get(key);
    if (!validator) return { ok: false, code: "schema_not_registered" };
    if (!validator(value)) return { ok: false, code: "schema_invalid", errors: validator.errors };
    return { ok: true, event: value as ProcessStartEvent };
  }
}

export function defaultForensicEventRegistry(): ForensicEventRegistry {
  return new ForensicEventRegistry(
    resolve(fileURLToPath(new URL("../../../CIM_Specification/schemas/", import.meta.url))),
  );
}
