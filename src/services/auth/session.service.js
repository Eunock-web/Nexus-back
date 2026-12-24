import { hashToken } from "#lib/crypto";
import { NotFoundException, UnauthorizedException } from "#lib/exceptions";
import { signToken, TokenType, verifyToken } from "#lib/jwt";
import prisma from "#lib/prisma";

const ACCESS_TOKEN_LIFETIME = "15m";
const MFA_TOKEN_LIFETIME = "5m";
const REFRESH_TOKEN_LIFETIME = "7d";
const REFRESH_TOKEN_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;

async function issueTokens(userId) {
  const [accessToken, refreshToken] = await Promise.all([
    signToken(userId, TokenType.ACCESS, ACCESS_TOKEN_LIFETIME),
    signToken(userId, TokenType.REFRESH, REFRESH_TOKEN_LIFETIME),
  ]);

  return { accessToken, refreshToken, expiresAt: new Date(Date.now() + REFRESH_TOKEN_LIFETIME_MS) };
}

export class SessionService {
  /**
   * Point d'entrée commun à toutes les connexions (mot de passe et OAuth) :
   * si la 2FA est active, aucun token de session n'est délivré avant le code.
   */
  static async startLogin(user, meta) {
    if (user.twoFactorEnable) {
      return {
        requires2FA: true,
        mfaToken: await signToken(user.id, TokenType.MFA, MFA_TOKEN_LIFETIME),
      };
    }

    return this.create(user, meta);
  }

  static async create(user, { userAgent, ipAddress }) {
    const tokens = await issueTokens(user.id);

    await prisma.session.create({
      data: {
        userId: user.id,
        refreshToken: hashToken(tokens.refreshToken),
        userAgent,
        ipAddress,
        expirates: tokens.expiresAt,
      },
    });

    return { user, ...tokens };
  }

  /** Remplace le refresh token : l'ancien devient inutilisable. */
  static async rotate(refreshToken) {
    const { userId } = await verifyToken(refreshToken, TokenType.REFRESH);
    const tokens = await issueTokens(userId);

    // Opération atomique : deux appels simultanés ne peuvent pas consommer le même token
    const { count } = await prisma.session.updateMany({
      where: { userId, refreshToken: hashToken(refreshToken), expirates: { gt: new Date() } },
      data: { refreshToken: hashToken(tokens.refreshToken), expirates: tokens.expiresAt },
    });

    if (count === 0) {
      throw new UnauthorizedException("Session expirée");
    }

    return tokens;
  }

  static async revokeByToken(refreshToken) {
    await prisma.session.deleteMany({ where: { refreshToken: hashToken(refreshToken) } });
  }

  static async revoke(userId, sessionId) {
    const { count } = await prisma.session.deleteMany({ where: { id: sessionId, userId } });

    if (count === 0) {
      throw new NotFoundException("Session introuvable");
    }
  }

  static async revokeAll(userId) {
    await prisma.session.deleteMany({ where: { userId } });
  }

  static async findAll(userId) {
    return prisma.session.findMany({
      where: { userId, expirates: { gt: new Date() } },
      select: { id: true, userAgent: true, ipAddress: true, createdAt: true },
      orderBy: { createdAt: "desc" },
    });
  }
}
