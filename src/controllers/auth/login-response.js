import { UserDto } from "#dto/user.dto";
import { setRefreshCookie } from "#lib/cookies";

/**
 * Réponse commune à toutes les connexions. Le refresh token ne part que dans
 * le cookie httpOnly : dans le JSON, il serait lisible par un script malveillant.
 */
export function sendLoginResponse(res, login) {
  if (login.requires2FA) {
    return res.json({
      success: true,
      requires2FA: true,
      mfaToken: login.mfaToken,
      message: "Veuillez entrer votre code de sécurité",
    });
  }

  setRefreshCookie(res, login);
  return res.json({
    success: true,
    message: "Connexion réussie",
    response: "Connexion réussie",
    accessToken: login.accessToken,
    user: UserDto.transform(login.user),
  });
}
