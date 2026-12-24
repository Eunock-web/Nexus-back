import pino from "pino";
import pinoHttp from "pino-http";
import { env, isProduction } from "#config/env";

const LOG_LEVELS = { production: "info", development: "debug", test: "silent" };

export const logger = pino({
  level: LOG_LEVELS[env.NODE_ENV],
  transport: isProduction ? undefined : { target: "pino-pretty", options: { colorize: true } },
});

/** Masque les secrets portés par l'URL : liens de réinitialisation ou d'invitation, code OAuth. */
export function redactUrl(url) {
  return url
    .replace(/\/(reset-password|verify)\/[^/?]+/g, "/$1/[REDACTED]")
    .replace(/([?&](?:code|state)=)[^&]+/g, "$1[REDACTED]");
}

export const httpLogger = pinoHttp({
  logger,
  redact: ["req.headers.authorization", "req.headers.cookie", 'res.headers["set-cookie"]'],
  // Journalise l'URL masquée, sans les query et params bruts
  serializers: {
    req: ({ id, method, url, headers, remoteAddress }) => ({
      id,
      method,
      url: redactUrl(url),
      headers,
      remoteAddress,
    }),
    res: (res) => ({
      ...res,
      headers: res.headers?.location
        ? { ...res.headers, location: redactUrl(res.headers.location) }
        : res.headers,
    }),
  },
});
