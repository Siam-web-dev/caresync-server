import { connectDb } from "../src/config/db.js";
import { createApp } from "../src/app.js";

const app = createApp();

// Skip DB connect for lightweight health/root probes so Vercel never 504s
const HEALTH_PATHS = new Set(["/", "/api/v1/health", "/favicon.ico"]);

export default async function handler(req, res) {
  const pathname = (req.url || "/").split("?")[0];

  if (!HEALTH_PATHS.has(pathname)) {
    try {
      await connectDb();
    } catch (err) {
      res.statusCode = 503;
      res.setHeader("Content-Type", "application/json");
      res.end(
        JSON.stringify({
          success: false,
          message:
            "Database connection failed. Check MONGODB_URL and MongoDB Atlas Network Access (allow 0.0.0.0/0).",
          errors: [err?.message || "Connection timeout"],
        })
      );
      return;
    }
  }

  return app(req, res);
}
