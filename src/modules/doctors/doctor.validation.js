import { z } from "zod";

export const doctorProfileSchema = z.object({
  fullName: z.string().min(2).max(120).optional(),
  avatar: z.string().url().or(z.literal("")).optional(),
  departmentId: z.string().min(1, "Department is required."),
  specialization: z.string().min(2).max(120),
  qualifications: z.string().min(2).max(200),
  experienceYears: z.coerce.number().int().min(0).max(70),
  registrationNumber: z.string().min(3).max(80),
  clinicId: z.string().optional().default(""),
  clinicName: z.string().max(150).optional().default(""),
  location: z.string().min(2).max(120),
  consultationFee: z.coerce.number().min(0).max(100000),
  consultationModes: z
    .array(z.enum(["Online", "In-Person"]))
    .min(1, "Select at least one consultation mode."),
  biography: z.string().min(10).max(2000),
  licenseDocumentUrl: z.string().url().or(z.literal("")).optional(),
});

export const doctorQuerySchema = z.object({
  search: z.string().max(120).optional(),
  department: z.string().max(120).optional(),
  location: z.string().max(120).optional(),
  minFee: z.coerce.number().min(0).optional(),
  maxFee: z.coerce.number().min(0).optional(),
  minRating: z.coerce.number().min(0).max(5).optional(),
  minExperience: z.coerce.number().min(0).max(70).optional(),
  sort: z
    .enum(["popular", "rating", "fee_asc", "fee_desc", "experience", "newest"])
    .optional()
    .default("popular"),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(9),
});

export const adminDoctorVerifySchema = z.object({
  verificationStatus: z.enum(["verified", "pending", "rejected", "suspended"]),
  rejectionReason: z.string().max(500).optional().default(""),
});
