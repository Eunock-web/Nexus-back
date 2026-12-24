import crypto from "node:crypto";
import { env } from "#config/env";

/** Code numérique à 6 chiffres. La borne haute de randomInt est exclue. */
export function generateOtp() {
  return crypto.randomInt(0, 1_000_000).toString().padStart(6, "0");
}

export function generateToken() {
  return crypto.randomBytes(32).toString("base64url");
}

/** Empreinte à stocker en base à la place d'un secret, pour qu'une fuite de la base ne l'expose pas. */
export function hashToken(value) {
  return crypto.createHmac("sha256", env.JWT_SECRET).update(value).digest("hex");
}

export function safeEqual(a, b) {
  const bufferA = Buffer.from(String(a));
  const bufferB = Buffer.from(String(b));
  return bufferA.length === bufferB.length && crypto.timingSafeEqual(bufferA, bufferB);
}
