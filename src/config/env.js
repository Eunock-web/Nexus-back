import "dotenv/config";
import { z } from "zod";

// Une variable déclarée mais vide dans le .env équivaut à une variable absente
const definedEnv = Object.fromEntries(
  Object.entries(process.env).filter(([, value]) => value?.trim()),
);

const httpUrl = z.url({ protocol: /^https?$/ });

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string("DATABASE_URL est requise"),
  JWT_SECRET: z
    .string("JWT_SECRET est requise")
    .min(32, "JWT_SECRET doit faire au moins 32 caractères (openssl rand -hex 64)"),

  FRONTEND_URL: httpUrl.default("http://localhost:5173"),
  // Origines autorisées par CORS, séparées par des virgules
  CORS_ORIGINS: z
    .string()
    .default("http://localhost:5173")
    .transform((value) => value.split(",").map((origin) => origin.trim().replace(/\/$/, ""))),
  // Nombre de proxys de confiance devant l'API (0 si elle est exposée directement)
  TRUST_PROXY: z.coerce.number().int().min(0).default(1),

  EMAIL_HOST: z.string().optional(),
  EMAIL_PORT: z.coerce.number().int().positive().default(587),
  EMAIL_USERNAME: z.string().optional(),
  EMAIL_PASSWORD: z.string().optional(),
  EMAIL_FROM: z.string().default('"Nexus App" <no-reply@nexus.com>'),

  GOOGLE_ID_CLIENT: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  GOOGLE_REDIRECT_URI: httpUrl.optional(),

  GITHUB_ID_CLIENT: z.string().optional(),
  GITHUB_CLIENT_SECRET: z.string().optional(),
  GITHUB_REDIRECT_URI: httpUrl.optional(),
});

const result = envSchema.safeParse(definedEnv);

if (!result.success) {
  throw new Error(`Configuration invalide :\n${z.prettifyError(result.error)}`);
}

export const env = Object.freeze(result.data);
export const isProduction = env.NODE_ENV === "production";
