import { z } from "zod";

export const createProjectSchema = z.object({
  name: z.string().trim().min(3, "Le nom doit avoir au moins 3 caractères").max(150),
  description: z.string().max(10_000).optional(),
  tagname: z.string().trim().min(1).max(50).optional(),
  couleur: z
    .string()
    .regex(/^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i, "Couleur hexadécimale attendue")
    .optional(),
});
