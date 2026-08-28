import { describe, expect, it } from "vitest";
import { createSessionToken, safeEqual, sha256 } from "./security.js";

describe("security primitives", () => {
  it("hashes and compares values", () => {
    expect(sha256("abc")).toHaveLength(64);
    expect(safeEqual("same", "same")).toBe(true);
    expect(safeEqual("a", "different")).toBe(false);
  });
  it("issues signed opaque session tokens", () => {
    const first = createSessionToken("secret");
    const second = createSessionToken("secret");
    expect(first.token).not.toBe(second.token);
    expect(first.tokenHash).toBe(sha256(first.token));
  });
});
