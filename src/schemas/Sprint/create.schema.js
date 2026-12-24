import { z } from "zod";
import { dateRangeError, dateSchema, isValidDateRange } from "#schemas/date-range.schema";

export const createSprintSchema = z
  .object({
    name: z.string().trim().min(3, "Le nom doit faire au moins 3 caractères").max(150),
    startDate: dateSchema,
    endDate: dateSchema,
  })
  .refine(isValidDateRange, dateRangeError);
