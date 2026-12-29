export class ApiResponse {
  constructor(message = "Operation successful", data = {}) {
    this.success = true;
    this.message = message;
    this.data = data;
  }
}

export function sendSuccess(
  res,
  { statusCode = 200, message = "Operation successful", data = {} } = {}
) {
  return res.status(statusCode).json(new ApiResponse(message, data));
}

export function sendError(
  res,
  { statusCode = 500, message = "Internal server error", errors = [] } = {}
) {
  return res.status(statusCode).json({
    success: false,
    message,
    errors,
  });
}
