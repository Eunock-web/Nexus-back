import { generateOtp, generateToken, hashToken, safeEqual } from "#lib/crypto";
import { BadRequestException, HttpException, NotFoundException } from "#lib/exceptions";
import { frontendUrl } from "#lib/frontend-url";
import { sendMail } from "#lib/mailer";
import { hashPassword } from "#lib/password";
import prisma from "#lib/prisma";
import { revokeUnverifiedAccess } from "#services/auth/account-recovery";
import { otpTemplate } from "#templates/otp-email";
import { resetPasswordTemplate } from "#templates/resetTemplate";

const OtpType = Object.freeze({
  EMAIL_VERIFICATION: "EMAIL_VERIFICATION",
  PASSWORD_RESET: "PASSWORD_RESET",
});

const VERIFICATION_LIFETIME_MINUTES = 15;
const RESET_LIFETIME_MINUTES = 60;
const MAX_ATTEMPTS = 5;

// L'email entre dans l'empreinte : deux comptes peuvent recevoir le même code sans collision
const hashVerificationCode = (email, code) => hashToken(`${email}:${code}`);

async function saveOtp(email, type, code, lifetimeMinutes) {
  const expirateAt = new Date(Date.now() + lifetimeMinutes * 60 * 1000);

  await prisma.otpModel.upsert({
    where: { email_type: { email, type } },
    create: { email, type, code, expirateAt },
    update: { code, expirateAt, attempts: 0 },
  });
}

export class OtpService {
  static async sendVerificationCode(email) {
    const code = generateOtp();
    await saveOtp(
      email,
      OtpType.EMAIL_VERIFICATION,
      hashVerificationCode(email, code),
      VERIFICATION_LIFETIME_MINUTES,
    );

    await sendMail({
      to: email,
      subject: "Vérification de votre compte",
      html: otpTemplate(code, VERIFICATION_LIFETIME_MINUTES),
    });
  }

  /** Ne fait rien si le compte n'existe pas ou est déjà validé. */
  static async resendVerificationCode(email) {
    const user = await prisma.user.findUnique({ where: { email } });

    if (user && !user.isVerified) {
      await this.sendVerificationCode(email);
    }
  }

  static async verifyEmail(email, code) {
    // Compte la tentative avant de comparer, pour que des essais simultanés ne dépassent pas la limite
    const { count } = await prisma.otpModel.updateMany({
      where: {
        email,
        type: OtpType.EMAIL_VERIFICATION,
        attempts: { lt: MAX_ATTEMPTS },
        expirateAt: { gt: new Date() },
      },
      data: { attempts: { increment: 1 } },
    });

    const where = { email_type: { email, type: OtpType.EMAIL_VERIFICATION } };
    const otp = count > 0 ? await prisma.otpModel.findUnique({ where }) : null;

    if (!otp || !safeEqual(otp.code, hashVerificationCode(email, code))) {
      throw new BadRequestException("Code invalide ou expiré");
    }

    await prisma.$transaction([
      prisma.user.update({ where: { email }, data: { isVerified: true } }),
      prisma.otpModel.delete({ where }),
    ]);
  }

  /** Ne fait rien si aucun compte ne correspond à cet email. */
  static async sendPasswordResetLink(email) {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) return;

    const token = generateToken();
    await saveOtp(email, OtpType.PASSWORD_RESET, hashToken(token), RESET_LIFETIME_MINUTES);

    await sendMail({
      to: email,
      subject: "Réinitialisation de votre mot de passe",
      html: resetPasswordTemplate(frontendUrl(`reset-password/${token}`)),
    });
  }

  /** Vérifie un lien de réinitialisation sans le consommer. */
  static async findPasswordReset(token) {
    const reset = await prisma.otpModel.findFirst({
      where: { code: hashToken(token), type: OtpType.PASSWORD_RESET },
    });

    if (!reset) {
      throw new NotFoundException("Lien invalide ou déjà utilisé.");
    }
    if (reset.expirateAt <= new Date()) {
      throw new HttpException(410, "Ce lien a expiré. Veuillez refaire une demande.");
    }

    return reset;
  }

  static async resetPassword(token, newPassword) {
    const { id, code, email } = await this.findPasswordReset(token);
    const password = await hashPassword(newPassword);

    await prisma.$transaction(async (tx) => {
      // Le lien ne sert qu'une fois, même si deux requêtes arrivent en même temps
      const { count } = await tx.otpModel.deleteMany({ where: { id, code } });
      if (count === 0) {
        throw new NotFoundException("Lien invalide ou déjà utilisé.");
      }

      const user = await tx.user.findUniqueOrThrow({ where: { email } });
      if (!user.isVerified) {
        await revokeUnverifiedAccess(tx, user.id);
      }

      // Le lien reçu par email prouve aussi que l'adresse appartient à l'utilisateur
      await tx.user.update({ where: { id: user.id }, data: { password, isVerified: true } });
      await tx.session.deleteMany({ where: { userId: user.id } });
    });
  }
}
