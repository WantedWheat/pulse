import { createHash, timingSafeEqual } from "node:crypto";

/** Shorter secrets are treated as "not configured", so a weak or placeholder value can't open the route. */
export const MIN_SECRET_LENGTH = 32;

/**
 * True only when the request sends `Authorization: Bearer <secret>` with the exact secret.
 *
 * Fails closed: with no secret configured (or one that's too short), nothing is authorized.
 * Both values are hashed before comparing so they have the same length, and `timingSafeEqual`
 * takes the same time whether a guess is close or not, so timing can't leak the secret.
 */
export function isAuthorized(authorizationHeader: string | null, secret: string | undefined): boolean {
  if (!secret || secret.length < MIN_SECRET_LENGTH) return false;

  const prefix = "Bearer ";
  if (!authorizationHeader?.startsWith(prefix)) return false;
  const given = authorizationHeader.slice(prefix.length);

  return timingSafeEqual(sha256(given), sha256(secret));
}

function sha256(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}
