import { z } from "zod";

export const appointmentCreateSchema = z.object({
  slotId: z.string().min(1, "Slot ID is required."),
  consultationMode: z.enum(["Online", "In-Person"]).optional(),
  symptoms: z.string().min(3, "Please briefly describe your symptoms.").max(1000),
});

export const appointmentStatusSchema = z.object({
  appointmentStatus: z
    .enum(["Pending", "Confirmed", "In-Progress", "Completed", "Cancelled"])
    .optional(),
  attendance: z.enum(["Unmarked", "Present", "No-Show"]).optional(),
  consultationNotes: z.string().max(2000).optional(),
});
