import { ZodError } from "zod";
import { env } from "../config/env.js";
import { sendError } from "../utils/ApiResponse.js";

export function errorHandler(err, req, res, _next) {
  if (err instanceof ZodError) {
    const errors = err.issues.map((issue) => ({
      field: issue.path.join(".") || "request",
      message: issue.message,
    }));
    return sendError(res, { statusCode: 400, message: "Validation failed", errors });
  }

  if (err?.code === 11000) {
    const fields = Object.keys(err.keyPattern || {});
    return sendError(res, {
      statusCode: 409,
      message: fields.length
        ? `A record with this ${fields.join(", ")} already exists.`
        : "Conflict: duplicate resource.",
    });
  }

  if (err?.type === "entity.parse.failed") {
    return sendError(res, { statusCode: 400, message: "Malformed JSON request body." });
  }

  if (err?.message === "Origin not allowed by CORS policy") {
    return sendError(res, { statusCode: 403, message: err.message });
  }

  const statusCode = err?.statusCode || 500;
  const isServerError = statusCode >= 500;

  if (isServerError && !env.isProduction) {
    console.error(`[${req.method} ${req.originalUrl}]`, err.message);
  }

  const message =
    isServerError && env.isProduction
      ? "Internal server error"
      : err?.message || "Internal server error";

  return sendError(res, { statusCode, message, errors: err?.errors || [] });
}
