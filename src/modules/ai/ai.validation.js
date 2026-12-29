import { z } from "zod";

export const aiChatSchema = z.object({
  message: z.string().trim().min(2, "Please enter a health question.").max(1000),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(1500),
      })
    )
    .max(12)
    .optional()
    .default([]),
});
