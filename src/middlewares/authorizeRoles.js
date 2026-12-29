import { ApiError } from "../utils/ApiError.js";

export function authorizeRoles(...allowedRoles) {
  const normalized = allowedRoles.map((r) => String(r).toLowerCase());

  return (req, _res, next) => {
    if (!req.user) {
      return next(new ApiError(401, "Authentication required."));
    }
    if (!normalized.includes(String(req.user.role || "").toLowerCase())) {
      return next(
        new ApiError(403, "Forbidden: you do not have permission to access this resource.")
      );
    }
    return next();
  };
}
