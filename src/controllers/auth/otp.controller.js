import { logger } from "#lib/logger";
import { getRequestMeta } from "#lib/request-meta";
import { validateData } from "#lib/validate";
import { resendVerificationSchema, verifyEmailSchema } from "#schemas/auth/otp.schema";
import { disableTwoFactorSchema, verifyTwoFactorSchema } from "#schemas/auth/TwoFa.schema";
import { OtpService } from "#services/auth/otp.service";
import { TwoFactorService } from "#services/auth/TwoFA.service";
import { sendLoginResponse } from "./login-response.js";

export class OtpController {
  static async verifyEmail(req, res) {
    const { email, code } = validateData(verifyEmailSchema, req.body);
    await OtpService.verifyEmail(email, code);

    res.json({ success: true, message: "Votre compte a été validé avec succès." });
  }

  static async resendVerification(req, res) {
    const { email } = validateData(resendVerificationSchema, req.body);

    // Envoi en arrière-plan : ni la réponse ni sa durée ne révèlent si le compte existe
    OtpService.resendVerificationCode(email).catch((error) => {
      logger.error({ err: error }, "Échec de l'envoi du code de validation");
    });

    res.json({
      success: true,
      message: "Si ce compte existe et n'est pas validé, un code a été envoyé.",
    });
  }

  static async setupTwoFactor(req, res) {
    // Le front génère le QR code à partir de l'URL
    const { secret, otpauthUrl } = await TwoFactorService.setup(req.user.id);

    res.json({ success: true, otpauthUrl, secret });
  }

  /** Avec un `mfaToken`, termine une connexion. Sinon, active la 2FA de l'utilisateur connecté. */
  static async verifyTwoFactor(req, res) {
    const { code, mfaToken } = validateData(verifyTwoFactorSchema, req.body);

    if (mfaToken) {
      const login = await TwoFactorService.completeLogin(mfaToken, code, getRequestMeta(req));
      return sendLoginResponse(res, login);
    }

    await TwoFactorService.enable(req.user.id, code);
    return res.json({ success: true, message: "La double authentification a été activée." });
  }

  static async disableTwoFactor(req, res) {
    const { code } = validateData(disableTwoFactorSchema, req.body);
    await TwoFactorService.disable(req.user.id, code);

    res.json({
      success: true,
      response: "La double authentification a été désactivée avec succès.",
    });
  }
}
