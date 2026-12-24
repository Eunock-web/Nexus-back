import { consumeOAuthStateCookie, setOAuthStateCookie } from "#lib/cookies";
import { generateToken, safeEqual } from "#lib/crypto";
import { BadRequestException } from "#lib/exceptions";
import { getRequestMeta } from "#lib/request-meta";
import { OAuthService } from "#services/OAuth/auth.service";
import { sendLoginResponse } from "../auth/login-response.js";

function redirectToProvider(res, provider, getAuthUrl) {
  const state = generateToken();
  const authUrl = getAuthUrl(state);

  setOAuthStateCookie(res, provider, state);
  res.redirect(authUrl);
}

/** Le state prouve que ce navigateur a bien lancé la connexion (protection CSRF). */
function getVerifiedCode(req, res, provider) {
  const { code, state } = req.query;
  const expectedState = consumeOAuthStateCookie(req, res, provider);

  if (typeof code !== "string" || !code) {
    throw new BadRequestException("Code d'authentification manquant");
  }
  if (typeof state !== "string" || !expectedState || !safeEqual(state, expectedState)) {
    throw new BadRequestException("Paramètre state invalide. Relancez la connexion.");
  }

  return code;
}

export class OAuthController {
  static googleRedirect(req, res) {
    redirectToProvider(res, "google", OAuthService.getGoogleAuthUrl);
  }

  static async googleCallback(req, res) {
    const code = getVerifiedCode(req, res, "google");
    sendLoginResponse(res, await OAuthService.loginWithGoogle(code, getRequestMeta(req)));
  }

  static githubRedirect(req, res) {
    redirectToProvider(res, "github", OAuthService.getGithubAuthUrl);
  }

  static async githubCallback(req, res) {
    const code = getVerifiedCode(req, res, "github");
    sendLoginResponse(res, await OAuthService.loginWithGithub(code, getRequestMeta(req)));
  }
}
