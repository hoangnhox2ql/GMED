import { createHash } from "crypto";

/**
 * Hashes a refresh token for at-rest storage. Refresh tokens are high-entropy
 * JWTs, so a fast SHA-256 digest (not a slow password hash) is appropriate and
 * keeps lookups deterministic. Only the digest is ever persisted, so a database
 * read leak cannot be replayed as a valid session.
 */
export const hashRefreshToken = (token: string): string =>
    createHash("sha256").update(token).digest("hex");
