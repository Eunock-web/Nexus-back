import crypto from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import { env } from "#config/env";
import { UnauthorizedException } from "#lib/exceptions";

const ALGORITHM = "HS256";
const secret = new TextEncoder().encode(env.JWT_SECRET);

/** Le type est vérifié à chaque lecture : un refresh token ne vaut pas access token. */
export const TokenType = Object.freeze({
  ACCESS: "access",
  REFRESH: "refresh",
  MFA: "mfa",
});

export async function signToken(userId, type, expiresIn) {
  return new SignJWT({ type })
    .setProtectedHeader({ alg: ALGORITHM })
    .setSubject(String(userId))
    .setJti(crypto.randomUUID())
    .setIssuedAt()
    .setExpirationTime(expiresIn)
    .sign(secret);
}

export async function verifyToken(token, expectedType) {
  let payload;
  try {
    ({ payload } = await jwtVerify(token, secret, { algorithms: [ALGORITHM] }));
  } catch {
    throw new UnauthorizedException("Token invalide ou expiré.");
  }

  const userId = Number(payload.sub);
  if (payload.type !== expectedType || !Number.isInteger(userId)) {
    throw new UnauthorizedException("Token invalide ou expiré.");
  }

  return { userId };
}
