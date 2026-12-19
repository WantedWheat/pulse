import { describe, expect, it } from "vitest";
import { isAuthorized, MIN_SECRET_LENGTH } from "../../src/lib/sync/auth";

const secret = "a".repeat(MIN_SECRET_LENGTH);

describe("isAuthorized", () => {
  it("accepts the exact secret as a Bearer token", () => {
    expect(isAuthorized(`Bearer ${secret}`, secret)).toBe(true);
  });

  it("rejects a missing header", () => {
    expect(isAuthorized(null, secret)).toBe(false);
  });

  it("rejects a wrong secret, including one that's almost right", () => {
    expect(isAuthorized("Bearer nope", secret)).toBe(false);
    expect(isAuthorized(`Bearer ${secret.slice(0, -1)}b`, secret)).toBe(false);
    expect(isAuthorized(`Bearer ${secret}x`, secret)).toBe(false);
  });

  it("requires the Bearer scheme", () => {
    expect(isAuthorized(secret, secret)).toBe(false);
    expect(isAuthorized(`Basic ${secret}`, secret)).toBe(false);
  });

  it("fails closed when no secret is configured", () => {
    expect(isAuthorized("Bearer ", undefined)).toBe(false);
    expect(isAuthorized("Bearer ", "")).toBe(false);
  });

  it("refuses a secret that's too short, even if it matches", () => {
    const short = "a".repeat(MIN_SECRET_LENGTH - 1);
    expect(isAuthorized(`Bearer ${short}`, short)).toBe(false);
  });
});
