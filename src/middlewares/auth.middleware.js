import { UnauthorizedException } from "#lib/exceptions";
import { TokenType, verifyToken } from "#lib/jwt";

export function getBearerToken(req) {
  const [scheme, token] = req.headers.authorization?.split(" ") ?? [];
  return scheme?.toLowerCase() === "bearer" ? token : undefined;
}

/**
 * Seul un access token envoyé dans le header Authorization est accepté.
 * Le cookie refreshToken ne sert qu'à /refresh et /logout.
 */
export async function isAuth(req, res, next) {
  const token = getBearerToken(req);

  if (!token) {
    throw new UnauthorizedException("Accès refusé. Token manquant.");
  }

  const { userId } = await verifyToken(token, TokenType.ACCESS);
  req.user = { id: userId };
  next();
}

/** Seconde étape de connexion : le token MFA du corps remplace l'access token. */
export function isAuthUnlessMfa(req, res, next) {
  return req.body?.mfaToken ? next() : isAuth(req, res, next);
}
