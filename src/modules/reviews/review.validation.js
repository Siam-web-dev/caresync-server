import { z } from "zod";

export const reviewSchema = z.object({
  appointmentId: z.string().optional(),
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().min(3).max(800),
});
