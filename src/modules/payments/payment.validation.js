import { z } from "zod";

export const createCheckoutSessionSchema = z.object({
  appointmentId: z.string().min(1, "Appointment ID is required."),
});

export const cancelReservationSchema = z.object({
  sessionId: z.string().optional(),
  transactionId: z.string().optional(),
  appointmentId: z.string().optional(),
});
