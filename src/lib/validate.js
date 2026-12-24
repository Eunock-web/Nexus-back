import { z } from "zod";
import { BadRequestException, ValidationException } from "#lib/exceptions";

const MAX_POSTGRES_INT = 2_147_483_647;

/**
 * Cette fonction vérifie que les données reçues respectent les règles prévues.
 * Si ce n'est pas le cas, elle lève une erreur (Exception) que le serveur catchera.
 */
export function validateData(schema, data) {
  const result = schema.safeParse(data ?? {});

  if (!result.success) {
    const { fieldErrors, formErrors } = z.flattenError(result.error);
    throw new ValidationException(formErrors.length ? { ...fieldErrors, formErrors } : fieldErrors);
  }

  return result.data;
}

/** Convertit un identifiant reçu dans l'URL en entier, ou lève une erreur 400. */
export function parseId(value, name = "id") {
  const id = /^\d+$/.test(value) ? Number(value) : NaN;

  if (!(id > 0 && id <= MAX_POSTGRES_INT)) {
    throw new BadRequestException(`Le paramètre ${name} est invalide`);
  }

  return id;
}
