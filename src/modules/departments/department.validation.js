import { z } from "zod";

export const departmentSchema = z.object({
  name: z.string().min(2).max(100),
  description: z.string().min(5).max(500),
  image: z.string().url().or(z.literal("")).optional().default(""),
  icon: z.string().max(60).optional().default("Stethoscope"),
});
