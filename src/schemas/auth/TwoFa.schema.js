import { z } from "zod";
import { otpCodeSchema } from "#schemas/auth/otp.schema";

export const verifyTwoFactorSchema = z.object({
  code: otpCodeSchema,
  // Présent à la connexion, absent lors de l'activation de la 2FA
  mfaToken: z.string().optional(),
});

export const disableTwoFactorSchema = z.object({
  code: otpCodeSchema,
});
