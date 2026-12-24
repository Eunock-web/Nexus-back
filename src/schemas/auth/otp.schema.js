import { z } from "zod";
import { emailSchema } from "#schemas/auth/register.schema";

export const otpCodeSchema = z
  .string("Le code est requis")
  .regex(/^\d{6}$/, "Le code doit contenir 6 chiffres");

export const verifyEmailSchema = z.object({
  email: emailSchema,
  code: otpCodeSchema,
});

export const resendVerificationSchema = z.object({
  email: emailSchema,
});
