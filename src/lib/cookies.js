import { isProduction } from "#config/env";

export const REFRESH_TOKEN_COOKIE = "refreshToken";

const refreshCookieOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite: "strict",
  path: "/",
};

const oauthStateCookieOptions = {
  httpOnly: true,
  secure: isProduction,
  // "lax" : le cookie doit accompagner la redirection venant de Google ou GitHub
  sameSite: "lax",
  path: "/",
};

const oauthStateCookie = (provider) => `oauth_state_${provider}`;

export function setRefreshCookie(res, { refreshToken, expiresAt }) {
  res.cookie(REFRESH_TOKEN_COOKIE, refreshToken, { ...refreshCookieOptions, expires: expiresAt });
}

export function clearRefreshCookie(res) {
  res.clearCookie(REFRESH_TOKEN_COOKIE, refreshCookieOptions);
}

export function setOAuthStateCookie(res, provider, state) {
  res.cookie(oauthStateCookie(provider), state, {
    ...oauthStateCookieOptions,
    maxAge: 10 * 60 * 1000,
  });
}

/** Lit le state puis l'efface : il ne sert qu'une fois. */
export function consumeOAuthStateCookie(req, res, provider) {
  const name = oauthStateCookie(provider);
  res.clearCookie(name, oauthStateCookieOptions);
  return req.cookies[name];
}
