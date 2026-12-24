import { fileURLToPath } from "node:url";
import swaggerJsdoc from "swagger-jsdoc";

const options = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "Nexus API Documentation",
      version: "1.0.0",
      description:
        "Documentation complète de l'API backend du projet Nexus - Authentification, Gestion Utilisateurs, 2FA et OAuth",
      contact: {
        name: "Support Nexus",
        email: "support@nexus.com",
      },
    },
    servers: [{ url: "/api", description: "Ce serveur" }],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
          description:
            "JWT Token pour l'authentification. Access token à envoyer dans le header Authorization",
        },
        cookieAuth: {
          type: "apiKey",
          in: "cookie",
          name: "refreshToken",
          description: "Refresh Token stocké automatiquement dans les cookies HTTP-Only",
        },
      },
      schemas: {
        User: {
          type: "object",
          properties: {
            id: { type: "integer", example: 1 },
            email: { type: "string", format: "email", example: "user@example.com" },
            firstname: { type: "string", example: "Jean" },
            lastname: { type: "string", example: "Dupont" },
            avatarUrl: { type: "string", nullable: true, example: null },
            createdAt: { type: "string", format: "date-time", example: "2026-01-23T10:00:00Z" },
          },
        },
        ErrorResponse: {
          type: "object",
          properties: {
            success: { type: "boolean", example: false },
            message: { type: "string", example: "Une erreur est survenue" },
            error: { type: "string", description: "Alias de message" },
            response: { type: "string", description: "Alias de message" },
            details: { type: "object", description: "Erreurs de validation par champ" },
          },
        },
        SuccessResponse: {
          type: "object",
          properties: {
            success: { type: "boolean", example: true },
            message: { type: "string" },
            response: { type: "string" },
          },
        },
      },
    },
  },
  apis: [fileURLToPath(new URL("../routes/**/*.js", import.meta.url))],
};

export const specs = swaggerJsdoc(options);
