import { hashToken } from "#lib/crypto";
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from "#lib/exceptions";
import { hashPassword, verifyPassword } from "#lib/password";
import prisma from "#lib/prisma";
import { SessionService } from "#services/auth/session.service";

/** Utilisateurs visibles par `userId` : lui-même et les membres de ses espaces de travail. */
const visibleTo = (userId) => ({
  OR: [
    { id: userId },
    {
      workSpaceMembers: {
        some: { workspace: { workSpaceMembers: { some: { userId } } } },
      },
    },
  ],
});

export class UserService {
  static async register({ password, ...profile }) {
    const existingUser = await prisma.user.findUnique({ where: { email: profile.email } });
    if (existingUser) {
      throw new ConflictException("Cet email est déjà utilisé");
    }

    return prisma.user.create({
      data: { ...profile, password: await hashPassword(password) },
    });
  }

  static async login(email, password, meta) {
    const user = await prisma.user.findUnique({ where: { email } });

    if (!(await verifyPassword(user?.password, password))) {
      throw new UnauthorizedException("Identifiants invalides");
    }

    // Après le mot de passe : l'état du compte n'est révélé qu'à son propriétaire
    if (!user.isVerified) {
      throw new ForbiddenException("Validez votre email avant de vous connecter.", {
        code: "EMAIL_NOT_VERIFIED",
      });
    }

    return SessionService.startLogin(user, meta);
  }

  static async findVisibleUsers(userId) {
    return prisma.user.findMany({ where: visibleTo(userId), orderBy: { id: "asc" } });
  }

  static async findVisibleById(id, userId) {
    const user = await prisma.user.findFirst({ where: { id, ...visibleTo(userId) } });

    if (!user) {
      throw new NotFoundException("Utilisateur non trouvé");
    }

    return user;
  }

  static async findById(id) {
    const user = await prisma.user.findUnique({ where: { id } });

    if (!user) {
      throw new NotFoundException("Utilisateur non trouvé");
    }

    return user;
  }

  /**
   * Met à jour les champs fournis. Changer l'email ou le mot de passe exige le mot de passe actuel :
   * un access token volé ne suffit pas à prendre le contrôle du compte.
   * @param {String} [currentRefreshToken] - Session à conserver si le mot de passe change
   */
  static async updateProfile(userId, data, currentRefreshToken) {
    const { email, password, currentPassword, ...profile } = data;
    const user = await this.findById(userId);
    const emailChanged = email !== undefined && email !== user.email;

    if (emailChanged || password !== undefined) {
      if (!user.password) {
        throw new BadRequestException(
          "Définissez d'abord un mot de passe avec « mot de passe oublié ».",
        );
      }
      if (!currentPassword || !(await verifyPassword(user.password, currentPassword))) {
        throw new BadRequestException("Mot de passe actuel incorrect");
      }
    }

    const passwordHash = password && (await hashPassword(password));

    return prisma.$transaction(async (tx) => {
      if (emailChanged) {
        // Les codes et liens envoyés à l'ancienne adresse ne doivent plus fonctionner
        await tx.otpModel.deleteMany({ where: { email: user.email } });
      }
      if (passwordHash) {
        await tx.session.deleteMany({
          where: {
            userId,
            ...(currentRefreshToken && { refreshToken: { not: hashToken(currentRefreshToken) } }),
          },
        });
      }

      const updatedUser = await tx.user.update({
        where: { id: userId },
        data: {
          ...profile,
          password: passwordHash,
          ...(emailChanged && { email, isVerified: false }),
        },
      });

      return { user: updatedUser, emailChanged };
    });
  }

  /**
   * Trouve ou crée l'utilisateur d'une connexion OAuth, puis démarre sa connexion.
   * L'email doit avoir été vérifié par le provider.
   * @param {Object} oAuthData
   * @param {String} oAuthData.email - Email vérifié de l'utilisateur
   * @param {String} [oAuthData.name] - Nom complet de l'utilisateur
   * @param {String} [oAuthData.picture] - URL de l'avatar
   * @param {String} oAuthData.provider - Nom du provider (google, github)
   * @param {String} oAuthData.providerAccountId - ID unique du compte chez le provider
   * @param {Object} meta - Métadonnées de la session (userAgent, ipAddress)
   */
  static async loginWithOAuth(oAuthData, meta) {
    const { provider, providerAccountId } = oAuthData;

    // L'identifiant du provider prime sur l'email, qui peut changer
    const account = await prisma.oAuth.findUnique({
      where: { provider_providerAccountId: { provider, providerAccountId } },
      include: { user: true },
    });

    const user = account?.user ?? (await this.#linkOAuthAccount(oAuthData));
    return SessionService.startLogin(user, meta);
  }

  static async #linkOAuthAccount({ email, name, picture, provider, providerAccountId }) {
    const oauths = { create: { type: "oauth", provider, providerAccountId } };

    return prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({ where: { email } });

      if (!user) {
        const [firstname, ...lastnameParts] = name?.trim().split(/\s+/) ?? [];
        return tx.user.create({
          data: {
            email,
            firstname,
            lastname: lastnameParts.join(" ") || undefined,
            avatarUrl: picture,
            isVerified: true,
            oauths,
          },
        });
      }

      if (user.isVerified) {
        return tx.user.update({ where: { id: user.id }, data: { oauths } });
      }

      // Le compte existant n'a jamais prouvé posséder cet email : quelqu'un d'autre a pu
      // l'ouvrir à l'avance. On retire ses accès avant de le remettre au vrai propriétaire.
      await tx.session.deleteMany({ where: { userId: user.id } });
      return tx.user.update({
        where: { id: user.id },
        data: {
          isVerified: true,
          password: null,
          twoFactorEnable: false,
          twoFactorSecret: null,
          oauths,
        },
      });
    });
  }
}
