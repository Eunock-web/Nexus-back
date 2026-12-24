import app from "./app.js";
import { env } from "#config/env";
import { logger } from "#lib/logger";
import prisma from "#lib/prisma";

const server = app.listen(env.PORT, (error) => {
  if (error) {
    logger.fatal({ err: error }, "Impossible de démarrer le serveur");
    process.exit(1);
  }
  logger.info(`Serveur démarré sur http://localhost:${env.PORT}`);
  logger.info(`Documentation Swagger disponible sur http://localhost:${env.PORT}/api-docs`);
});

// Laisse les requêtes en cours se terminer avant de fermer la base
function shutdown(signal) {
  logger.info(`${signal} reçu, arrêt du serveur`);
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.once("SIGTERM", () => shutdown("SIGTERM"));
process.once("SIGINT", () => shutdown("SIGINT"));
