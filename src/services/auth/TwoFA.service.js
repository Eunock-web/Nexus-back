import { generateSecret, generateURI, verify } from "otplib";
import { BadRequestException, UnauthorizedException } from "#lib/exceptions";
import { TokenType, verifyToken } from "#lib/jwt";
import prisma from "#lib/prisma";
import { SessionService } from "#services/auth/session.service";
import { UserService } from "#services/auth/user.service";

const ISSUER = "Nexus";
// Accepte le code précédent et le suivant, pour tolérer un léger décalage d'horloge
const CLOCK_TOLERANCE_SECONDS = 30;

async function assertValidCode(user, code) {
  // `verify` renvoie un objet { valid }, et non un booléen
  const { valid } = await verify({
    secret: user.twoFactorSecret,
    token: code,
    epochTolerance: CLOCK_TOLERANCE_SECONDS,
  });

  if (!valid) {
    throw new BadRequestException("Code de vérification invalide ou expiré.");
  }
}

export class TwoFactorService {
  /** Génère un secret et l'URL pour Google Authenticator. La 2FA reste inactive jusqu'à `enable`. */
  static async setup(userId) {
    const user = await UserService.findById(userId);

    if (user.twoFactorEnable) {
      throw new BadRequestException("La 2FA est déjà activée.");
    }

    const secret = generateSecret();
    await prisma.user.update({ where: { id: userId }, data: { twoFactorSecret: secret } });

    return { secret, otpauthUrl: generateURI({ issuer: ISSUER, label: user.email, secret }) };
  }

  static async enable(userId, code) {
    const user = await UserService.findById(userId);

    if (user.twoFactorEnable) {
      throw new BadRequestException("La 2FA est déjà activée.");
    }
    if (!user.twoFactorSecret) {
      throw new BadRequestException("Configurez d'abord la 2FA.");
    }

    await assertValidCode(user, code);
    await prisma.user.update({ where: { id: userId }, data: { twoFactorEnable: true } });
  }

  static async disable(userId, code) {
    const user = await UserService.findById(userId);

    if (!user.twoFactorEnable) {
      throw new BadRequestException("La 2FA est déjà désactivée.");
    }

    await assertValidCode(user, code);
    await prisma.user.update({
      where: { id: userId },
      data: { twoFactorEnable: false, twoFactorSecret: null },
    });
  }

  /** Seconde étape de la connexion : échange le token MFA et le code contre une session. */
  static async completeLogin(mfaToken, code, meta) {
    const { userId } = await verifyToken(mfaToken, TokenType.MFA);
    const user = await prisma.user.findUnique({ where: { id: userId } });

    if (!user?.twoFactorEnable) {
      throw new UnauthorizedException("Session expirée");
    }

    await assertValidCode(user, code);
    return SessionService.create(user, meta);
  }
}
