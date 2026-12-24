import { z } from "zod";

export const emailSchema = z.email("Email invalide");

export const passwordSchema = z
  .string("Le mot de passe est requis")
  .min(8, "Il faut au moins 8 caractères")
  .max(128, "Il faut au plus 128 caractères")
  .regex(/[A-Z]/, "Il faut au moins une majuscule")
  .regex(/[a-z]/, "Il faut au moins une minuscule")
  .regex(/[0-9]/, "Il faut au moins un chiffre");

const nameSchema = z
  .string()
  .trim()
  .min(2, "Minimum 2 caractères")
  .max(100, "Maximum 100 caractères");

export const httpUrlSchema = z.url({ protocol: /^https?$/, error: "URL invalide" }).max(2048);

export const registerSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  firstname: nameSchema.optional(),
  lastname: nameSchema.optional(),
  avatarUrl: httpUrlSchema.optional(),
});

/** Tous les champs sont optionnels ; `currentPassword` est exigé pour changer l'email ou le mot de passe. */
export const updateProfileSchema = registerSchema.partial().extend({
  currentPassword: z.string().optional(),
});
