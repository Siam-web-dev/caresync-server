import { connectDb } from "../src/config/db.js";
import app from "../src/app.js";

const HEALTH_PATHS = new Set([
  "/",
  "/api/v1/health",
  "/favicon.ico",
]);

export default async function handler(req, res) {
  const pathname = (req.url || "/").split("?")[0];

  if (!HEALTH_PATHS.has(pathname)) {
    try {
      await connectDb();
    } catch (error) {
      console.error("Database connection failed:", error?.message || error);

      res.statusCode = 503;
      res.setHeader("Content-Type", "application/json");
      res.end(
        JSON.stringify({
          success: false,
          message:
            "Database connection failed. Verify MONGODB_URL and Atlas Network Access (allow 0.0.0.0/0).",
          errors: [error?.message || "Database connection timeout"],
        })
      );
      return;
    }
  }

  return app(req, res);
}
