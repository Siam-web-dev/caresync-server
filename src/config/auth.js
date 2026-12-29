import { createRemoteJWKSet } from "jose";
import { env } from "./env.js";

let jwksClient = null;

export function getAuthJwks() {
  if (!jwksClient) {
    const jwksUrl = new URL(`${env.betterAuthUrl}/api/auth/jwks`);
    jwksClient = createRemoteJWKSet(jwksUrl, {
      cooldownDuration: 30_000,
      cacheMaxAge: 10 * 60_000,
    });
  }
  return jwksClient;
}

export const authConfig = {
  issuer: env.betterAuthUrl,
  audience: env.betterAuthUrl,
  sessionEndpoint: `${env.betterAuthUrl}/api/auth/get-session`,
};
