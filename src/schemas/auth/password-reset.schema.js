import { z } from "zod";
import { emailSchema, passwordSchema } from "#schemas/auth/register.schema";

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z.object({
  token: z.string("Le token de réinitialisation est requis").min(1),
  password: passwordSchema,
});
