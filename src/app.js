import express from "express";
import cors from "cors";
import helmet from "helmet";

import { env } from "./config/env.js";
import { connectDb } from "./config/db.js";

import { globalLimiter } from "./middlewares/rateLimiter.js";
import { verifyAuth } from "./middlewares/verifyAuth.js";
import { authorizeRoles } from "./middlewares/authorizeRoles.js";
import { notFound } from "./middlewares/notFound.js";
import { errorHandler } from "./middlewares/errorHandler.js";

import { handleWebhook } from "./modules/payments/payment.controller.js";
import { operatorAnalytics } from "./modules/analytics/analytics.controller.js";

import v1Routes from "./routes/index.js";

export function createApp() {
  const app = express();

  app.set("trust proxy", 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: {
        policy: "cross-origin",
      },
    })
  );

  const allowedOrigins = new Set([
    ...env.clientUrls,
    ...env.betterAuthUrls,
    ...(env.isProduction
      ? []
      : [
          "http://localhost:3000",
          "http://127.0.0.1:3000",
        ]),
  ]);

  app.use(
    cors({
      origin(origin, callback) {
        if (
          !origin ||
          allowedOrigins.has(origin) ||
          origin.endsWith(".vercel.app")
        ) {
          return callback(null, true);
        }

        return callback(
          new Error("Origin not allowed by CORS policy")
        );
      },

      credentials: true,

      methods: [
        "GET",
        "POST",
        "PUT",
        "PATCH",
        "DELETE",
        "OPTIONS",
      ],

      allowedHeaders: [
        "Content-Type",
        "Authorization",
        "stripe-signature",
      ],
    })
  );

  // Ensure MongoDB is connected lazily for serverless runtimes (e.g. Vercel invoking src/app.js directly)
  app.use(async (req, res, next) => {
    const pathname = req.path || "/";
    if (
      req.method === "OPTIONS" ||
      pathname === "/" ||
      pathname === "/api/v1/health" ||
      pathname === "/favicon.ico"
    ) {
      return next();
    }
    try {
      await connectDb();
      return next();
    } catch (err) {
      return res.status(503).json({
        success: false,
        message:
          "Database connection failed. Verify MONGODB_URL and Atlas Network Access (allow 0.0.0.0/0).",
        errors: [err?.message || "Database connection timeout"],
      });
    }
  });

  // Stripe webhook must receive raw body
  // before express.json()
  app.post(
    "/api/v1/payments/webhook",
    express.raw({
      type: "application/json",
      limit: "2mb",
    }),
    handleWebhook
  );

  app.use(express.json({ limit: "1mb" }));

  app.use(
    express.urlencoded({
      extended: true,
      limit: "1mb",
    })
  );

  app.use("/api", globalLimiter);

  app.get("/", (_req, res) => {
    res.json({
      success: true,
      message: "CareSync Backend API",
      data: {
        version: "2.0.0",
        docs: "/api/v1/health",
      },
    });
  });

  app.get(
    "/api/analytics/operator",
    verifyAuth,
    authorizeRoles("operator", "admin"),
    operatorAnalytics
  );

  app.use("/api/v1", v1Routes);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

const app = createApp();

export default app;