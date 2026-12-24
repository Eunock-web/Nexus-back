import { UserDto } from "#dto/user.dto";
import { clearRefreshCookie, REFRESH_TOKEN_COOKIE, setRefreshCookie } from "#lib/cookies";
import { UnauthorizedException } from "#lib/exceptions";
import { logger } from "#lib/logger";
import { getRequestMeta } from "#lib/request-meta";
import { parseId, validateData } from "#lib/validate";
import { loginSchema } from "#schemas/auth/login.schema";
import { forgotPasswordSchema, resetPasswordSchema } from "#schemas/auth/password-reset.schema";
import { registerSchema, updateProfileSchema } from "#schemas/auth/register.schema";
import { OtpService } from "#services/auth/otp.service";
import { SessionService } from "#services/auth/session.service";
import { UserService } from "#services/auth/user.service";
import { sendLoginResponse } from "./login-response.js";

/** Le compte est déjà enregistré : un échec d'envoi ne doit pas faire échouer la requête. */
async function trySendVerificationCode(email) {
  try {
    await OtpService.sendVerificationCode(email);
    return "Un code de validation vous a été envoyé";
  } catch (error) {
    logger.error({ err: error }, "Échec de l'envoi du code de validation");
    return "Le code de validation n'a pas pu être envoyé. Demandez-en un nouveau.";
  }
}

export class UserController {
  static async register(req, res) {
    const data = validateData(registerSchema, req.body);
    const user = await UserService.register(data);

    res.status(201).json({
      success: true,
      response: "Inscription effectuée avec succès",
      otpResponse: await trySendVerificationCode(user.email),
      user: UserDto.transform(user),
    });
  }

  static async login(req, res) {
    const { email, password } = validateData(loginSchema, req.body);
    const login = await UserService.login(email, password, getRequestMeta(req));

    sendLoginResponse(res, login);
  }

  static async forgotPassword(req, res) {
    const { email } = validateData(forgotPasswordSchema, req.body);

    // Envoi en arrière-plan : ni la réponse ni sa durée ne révèlent si le compte existe
    OtpService.sendPasswordResetLink(email).catch((error) => {
      logger.error({ err: error }, "Échec de l'envoi du lien de réinitialisation");
    });

    res.json({ success: true, response: "Si cet email existe, un lien a été envoyé." });
  }

  /** Permet au front de vérifier le lien reçu par email avant d'afficher le formulaire. */
  static async verifyResetToken(req, res) {
    const { email } = await OtpService.findPasswordReset(req.params.token);

    res.json({ success: true, response: "Token valide.", email });
  }

  static async updatePassword(req, res) {
    const { token, password } = validateData(resetPasswordSchema, req.body);
    await OtpService.resetPassword(token, password);

    clearRefreshCookie(res);
    res.json({ success: true, response: "Mot de passe mis à jour avec succès" });
  }

  static async refresh(req, res) {
    const refreshToken = req.cookies[REFRESH_TOKEN_COOKIE];

    if (!refreshToken) {
      throw new UnauthorizedException("Veuillez vous reconnecter");
    }

    const tokens = await SessionService.rotate(refreshToken);
    setRefreshCookie(res, tokens);
    res.json({ success: true, accessToken: tokens.accessToken });
  }

  /** Ne demande pas d'access token : on doit pouvoir se déconnecter même s'il a expiré. */
  static async logout(req, res) {
    const refreshToken = req.cookies[REFRESH_TOKEN_COOKIE];

    clearRefreshCookie(res);
    if (refreshToken) {
      await SessionService.revokeByToken(refreshToken);
    }

    res.json({ success: true, response: "Déconnexion réussie" });
  }

  static async getSessions(req, res) {
    res.json({ success: true, response: await SessionService.findAll(req.user.id) });
  }

  static async revokeSession(req, res) {
    await SessionService.revoke(req.user.id, parseId(req.params.sessionId, "sessionId"));

    res.json({ success: true, response: "Session supprimée avec succès" });
  }

  static async revokeAllSessions(req, res) {
    await SessionService.revokeAll(req.user.id);

    clearRefreshCookie(res);
    res.json({ success: true, response: "Toutes les sessions ont été révoquées" });
  }

  static async getProfile(req, res) {
    const user = await UserService.findById(req.user.id);

    res.json({ success: true, user: UserDto.transform(user) });
  }

  static async updateProfile(req, res) {
    const data = validateData(updateProfileSchema, req.body);
    const { user, emailChanged } = await UserService.updateProfile(
      req.user.id,
      data,
      req.cookies[REFRESH_TOKEN_COOKIE],
    );

    res.json({
      success: true,
      response: "Profil mis à jour avec succès",
      ...(emailChanged && { otpResponse: await trySendVerificationCode(user.email) }),
      user: UserDto.transform(user),
    });
  }

  static async getAll(req, res) {
    const users = await UserService.findVisibleUsers(req.user.id);

    res.json({ success: true, users: UserDto.transform(users) });
  }

  static async getById(req, res) {
    const user = await UserService.findVisibleById(parseId(req.params.id), req.user.id);

    res.json({ success: true, user: UserDto.transform(user) });
  }
}
