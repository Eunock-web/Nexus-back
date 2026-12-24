import { z } from "zod";
import { dateRangeError, dateSchema, isValidDateRange } from "#schemas/date-range.schema";

export const createTaskSchema = z
  .object({
    title: z.string().trim().min(3, "Le titre doit faire au moins 3 caractères").max(200),
    description: z.string().max(10_000).optional(),
    startDate: dateSchema.optional(),
    endDate: dateSchema.optional(),
  })
  .refine(isValidDateRange, dateRangeError);
