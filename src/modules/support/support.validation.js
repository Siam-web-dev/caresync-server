import { z } from "zod";

export const contactSchema = z.object({
  name: z.string().min(2).max(120),
  email: z.string().email(),
  subject: z.string().min(2).max(180),
  message: z.string().min(10).max(2000),
});

export const ticketUpdateSchema = z.object({
  status: z.enum(["Open", "In-Review", "Resolved"]),
  resolutionNotes: z.string().max(1000).optional().default(""),
});
