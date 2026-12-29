import { z } from "zod";

const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;
const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const slotCreateSchema = z
  .object({
    date: z.string().regex(dateRegex, "Date must be in YYYY-MM-DD format."),
    startTime: z.string().regex(timeRegex, "Start time must be HH:mm (24h)."),
    endTime: z.string().regex(timeRegex, "End time must be HH:mm (24h)."),
    consultationFee: z.coerce.number().min(0).max(100000),
    consultationMode: z.enum(["Online", "In-Person"]),
  })
  .refine((d) => d.endTime > d.startTime, {
    message: "End time must be after start time.",
    path: ["endTime"],
  });

export const slotUpdateSchema = z
  .object({
    date: z.string().regex(dateRegex).optional(),
    startTime: z.string().regex(timeRegex).optional(),
    endTime: z.string().regex(timeRegex).optional(),
    consultationFee: z.coerce.number().min(0).max(100000).optional(),
    consultationMode: z.enum(["Online", "In-Person"]).optional(),
    status: z.enum(["Available", "Unavailable"]).optional(),
  })
  .refine((d) => !d.startTime || !d.endTime || d.endTime > d.startTime, {
    message: "End time must be after start time.",
    path: ["endTime"],
  });
