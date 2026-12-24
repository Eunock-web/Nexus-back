import { z } from "zod";

/** Date ISO 8601 ("2026-01-31" ou "2026-01-31T10:00:00Z") convertie en Date. */
export const dateSchema = z
  .union(
    [z.iso.date(), z.iso.datetime({ offset: true })],
    "Date invalide (format ISO 8601 attendu)",
  )
  .pipe(z.coerce.date());

export function isValidDateRange({ startDate, endDate }) {
  return !startDate || !endDate || endDate >= startDate;
}

export const dateRangeError = {
  path: ["endDate"],
  message: "La date de fin doit être postérieure ou égale à la date de début",
};
