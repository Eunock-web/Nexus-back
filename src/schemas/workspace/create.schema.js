import { z } from "zod";
import { emailSchema, httpUrlSchema } from "#schemas/auth/register.schema";

export const createWorkspaceSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, "Le nom de l'espace de travail doit faire au moins 3 caractères")
    .max(100),
  slug: z
    .string()
    .min(3, "Le slug de l'espace de travail doit faire au moins 3 caractères")
    .max(100)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Minuscules, chiffres et tirets uniquement"),
  logoUrl: httpUrlSchema.optional(),
  // Personne à inviter dans l'espace de travail
  email: emailSchema.optional(),
});
