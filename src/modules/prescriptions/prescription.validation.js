import { z } from "zod";

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const prescriptionSchema = z.object({
  appointmentId: z.string().min(1, "Appointment ID is required."),
  diagnosis: z.string().min(2).max(500),
  medicines: z
    .array(
      z.object({
        name: z.string().min(1).max(150),
        dosage: z.string().min(1).max(100),
        frequency: z.string().min(1).max(100),
        duration: z.string().min(1).max(100),
      })
    )
    .min(1, "Add at least one medicine."),
  advice: z.string().max(1000).optional().default(""),
  followUpDate: z.string().regex(dateRegex).or(z.literal("")).optional().default(""),
});
