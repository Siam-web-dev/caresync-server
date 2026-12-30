import {
  connectDb,
  ensureIndexes,
} from "../src/config/db.js";

import { createApp } from "../src/app.js";

const app = createApp();

const HEALTH_PATHS = new Set([
  "/",
  "/api/v1/health",
  "/favicon.ico",
]);

let dbPromise = null;

async function initializeDatabase() {
  if (!dbPromise) {
    dbPromise = (async () => {
      await connectDb();
      await ensureIndexes();
    })().catch((error) => {
      dbPromise = null;
      throw error;
    });
  }

  return dbPromise;
}

export default async function handler(req, res) {
  const pathname = (req.url || "/").split("?")[0];


  if (!HEALTH_PATHS.has(pathname)) {
    try {
      await initializeDatabase();
    } catch (error) {
      console.error(
        "Database initialization failed:",
        error
      );

      return res.status(503).json({
        success: false,
        message: "Database connection failed",
        errors: [
          error?.message || "Database connection timeout",
        ],
      });
    }
  }

  return app(req, res);
}