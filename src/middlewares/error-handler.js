import { HttpException } from "#lib/exceptions";
import { logger, redactUrl } from "#lib/logger";

const PRISMA_ERRORS = {
  P2002: { status: 409, message: "Cette ressource existe déjà" },
  P2025: { status: 404, message: "Ressource introuvable" },
};

function toHttpError(err) {
  if (err instanceof HttpException) {
    return { status: err.statusCode, message: err.message, details: err.details };
  }

  if (PRISMA_ERRORS[err.code]) {
    return PRISMA_ERRORS[err.code];
  }

  // Erreurs du parseur JSON (JSON invalide, corps trop volumineux...)
  if (err.type?.startsWith("entity.") || err.type === "encoding.unsupported") {
    return { status: err.status, message: "Corps de requête invalide" };
  }

  return { status: 500, message: "Erreur interne du serveur" };
}

// Express reconnaît un gestionnaire d'erreurs à ses 4 paramètres
export function errorHandler(err, req, res, next) {
  const { status, message, details } = toHttpError(err);
  const context = { err, path: redactUrl(req.path) };

  if (status >= 500) {
    logger.error(context, "Erreur non gérée");
  } else {
    logger.warn(context, message);
  }

  if (res.headersSent) {
    return next(err);
  }

  res.status(status).json({
    success: false,
    message,
    // Alias conservés pour les clients qui lisent encore ces anciens champs
    error: message,
    response: message,
    ...(details && { details }),
  });
}
