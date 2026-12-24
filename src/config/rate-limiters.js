import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import { TokenType, verifyToken } from "#lib/jwt";
import { getBearerToken } from "#middlewares/auth.middleware";

const FIFTEEN_MINUTES = 15 * 60 * 1000;

// Chaque limiteur a son propre compteur : une inscription ne consomme pas les essais de connexion.
// Les compteurs sont en mémoire : prévoir un store partagé (Redis) si l'API tourne sur plusieurs instances.
function createLimiter(options) {
  return rateLimit({
    windowMs: FIFTEEN_MINUTES,
    limit: 5,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      message: "Trop de tentatives. Réessayez dans 15 minutes.",
    },
    ...options,
  });
}

/**
 * Clé par compte et non par IP : un code à 6 chiffres ne doit pas pouvoir
 * être deviné en répartissant les essais sur plusieurs adresses.
 */
async function twoFactorKey(req) {
  const mfaToken = req.body?.mfaToken;
  try {
    const { userId } = mfaToken
      ? await verifyToken(mfaToken, TokenType.MFA)
      : await verifyToken(getBearerToken(req), TokenType.ACCESS);
    return `user:${userId}`;
  } catch {
    return ipKeyGenerator(req.ip);
  }
}

export const registerLimiter = createLimiter();
export const loginLimiter = createLimiter();
export const otpLimiter = createLimiter({ limit: 10 });
export const emailLimiter = createLimiter();
export const passwordResetLimiter = createLimiter({ limit: 10 });
export const workspaceCreationLimiter = createLimiter({ limit: 20 });
export const twoFactorLimiter = createLimiter({
  keyGenerator: twoFactorKey,
  skipSuccessfulRequests: true,
});
