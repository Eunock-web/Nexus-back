import { OAuth2Client } from "google-auth-library";
import { env } from "#config/env";
import { BadRequestException, HttpException } from "#lib/exceptions";
import { logger } from "#lib/logger";
import { UserService } from "#services/auth/user.service";

const GITHUB_TIMEOUT_MS = 10_000;

function assertConfigured(provider, ...values) {
  if (values.some((value) => !value)) {
    throw new HttpException(503, `La connexion avec ${provider} n'est pas configurée`);
  }
}

function getGoogleClient() {
  const { GOOGLE_ID_CLIENT, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI } = env;
  assertConfigured("Google", GOOGLE_ID_CLIENT, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI);
  return new OAuth2Client(GOOGLE_ID_CLIENT, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI);
}

/** Masque le détail de l'erreur au client, mais le garde dans les logs. */
function toAuthError(provider, error) {
  if (error instanceof HttpException) return error;

  logger.error({ err: error }, `Échec de l'authentification ${provider}`);
  return new HttpException(502, `L'authentification avec ${provider} a échoué`);
}

async function fetchGithub(url, options) {
  const response = await fetch(url, {
    ...options,
    signal: AbortSignal.timeout(GITHUB_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new Error(`GitHub a répondu ${response.status} sur ${new URL(url).pathname}`);
  }

  return response.json();
}

async function fetchGithubProfile(code) {
  const { access_token: accessToken, error } = await fetchGithub(
    "https://github.com/login/oauth/access_token",
    {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify({
        client_id: env.GITHUB_ID_CLIENT,
        client_secret: env.GITHUB_CLIENT_SECRET,
        redirect_uri: env.GITHUB_REDIRECT_URI,
        code,
      }),
    },
  );

  if (error || !accessToken) {
    throw new BadRequestException("Code d'authentification GitHub invalide ou expiré");
  }

  const headers = {
    Authorization: `Bearer ${accessToken}`,
    Accept: "application/vnd.github+json",
  };
  const [profile, emails] = await Promise.all([
    fetchGithub("https://api.github.com/user", { headers }),
    fetchGithub("https://api.github.com/user/emails", { headers }),
  ]);

  return { profile, email: emails.find((entry) => entry.primary && entry.verified)?.email };
}

export class OAuthService {
  static getGoogleAuthUrl(state) {
    return getGoogleClient().generateAuthUrl({ scope: ["profile", "email"], state });
  }

  static async loginWithGoogle(code, meta) {
    const client = getGoogleClient();
    let payload;

    try {
      const { tokens } = await client.getToken(code);
      const ticket = await client.verifyIdToken({
        idToken: tokens.id_token,
        audience: env.GOOGLE_ID_CLIENT,
      });
      payload = ticket.getPayload();
    } catch (error) {
      throw toAuthError("Google", error);
    }

    if (!payload.email || !payload.email_verified) {
      throw new BadRequestException("Votre compte Google n'a pas d'email vérifié");
    }

    return UserService.loginWithOAuth(
      {
        email: payload.email,
        name: payload.name,
        picture: payload.picture,
        provider: "google",
        providerAccountId: payload.sub,
      },
      meta,
    );
  }

  static getGithubAuthUrl(state) {
    const { GITHUB_ID_CLIENT, GITHUB_CLIENT_SECRET, GITHUB_REDIRECT_URI } = env;
    assertConfigured("GitHub", GITHUB_ID_CLIENT, GITHUB_CLIENT_SECRET, GITHUB_REDIRECT_URI);

    const url = new URL("https://github.com/login/oauth/authorize");
    url.search = new URLSearchParams({
      client_id: GITHUB_ID_CLIENT,
      redirect_uri: GITHUB_REDIRECT_URI,
      scope: "user:email",
      allow_signup: "true",
      state,
    });
    return url.toString();
  }

  static async loginWithGithub(code, meta) {
    let result;

    try {
      result = await fetchGithubProfile(code);
    } catch (error) {
      throw toAuthError("GitHub", error);
    }

    const { profile, email } = result;
    if (!email) {
      throw new BadRequestException("Votre compte GitHub n'a pas d'email principal vérifié");
    }

    return UserService.loginWithOAuth(
      {
        email,
        name: profile.name || profile.login,
        picture: profile.avatar_url,
        provider: "github",
        providerAccountId: String(profile.id),
      },
      meta,
    );
  }
}
