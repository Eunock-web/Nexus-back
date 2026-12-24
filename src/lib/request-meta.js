/** Informations de la requête enregistrées avec la session. */
export function getRequestMeta(req) {
  return { userAgent: req.get("user-agent"), ipAddress: req.ip };
}
