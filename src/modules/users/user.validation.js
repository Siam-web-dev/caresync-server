import { z } from "zod";

export const userProfileUpdateSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  phone: z.string().max(30).optional(),
  bio: z.string().max(1000).optional(),
  address: z.string().max(300).optional(),
  image: z.string().url().or(z.literal("")).optional(),
});

export const adminRoleUpdateSchema = z.object({
  role: z.enum(["admin", "operator", "user"]),
});

export const adminStatusUpdateSchema = z.object({
  status: z.enum(["active", "suspended"]),
});
