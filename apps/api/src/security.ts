import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const sha256 = (value: Buffer | string): string =>
  createHash("sha256").update(value).digest("hex");

export function safeEqual(actual: string, expected: string): boolean {
  const a = Buffer.from(actual);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function createSessionToken(secret: string): { token: string; tokenHash: string } {
  const nonce = randomBytes(32).toString("base64url");
  const signature = createHmac("sha256", secret).update(nonce).digest("base64url");
  const token = `${nonce}.${signature}`;
  return { token, tokenHash: sha256(token) };
}
