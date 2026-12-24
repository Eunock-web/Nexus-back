import { z } from "zod";
import { emailSchema } from "#schemas/auth/register.schema";

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Le mot de passe est requis"),
});
