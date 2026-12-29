import dotenv from "dotenv";

dotenv.config({ quiet: true });

const REQUIRED_VARS = ["CLIENT_URL", "BETTER_AUTH_URL"];

export function validateEnv() {
  const missing = REQUIRED_VARS.filter((name) => !process.env[name]);
  if (!process.env.MONGODB_URL && !process.env.MONGODB_URI) {
    missing.push("MONGODB_URL");
  }
  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variable(s): ${missing.join(", ")}`
    );
  }
}

export const env = {
  port: Number(process.env.PORT) || 8000,
  nodeEnv: process.env.NODE_ENV || "development",
  isProduction: process.env.NODE_ENV === "production",
  clientUrl: (process.env.CLIENT_URL || "http://localhost:3000").replace(/\/$/, ""),
  mongoUri: process.env.MONGODB_URL || process.env.MONGODB_URI || "",
  betterAuthSecret: process.env.BETTER_AUTH_SECRET || "",
  betterAuthUrl: (process.env.BETTER_AUTH_URL || "http://localhost:3000").replace(/\/$/, ""),
  geminiApiKey: process.env.GEMINI_API_KEY || "",
  geminiModel: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
  stripe: {
    secretKey: (process.env.STRIPE_SECRET_KEY || "").trim(),
    webhookSecret: (process.env.STRIPE_WEBHOOK_SECRET || "").trim(),
  },
};

export function isStripeConfigured() {
  return Boolean(env.stripe.secretKey);
}

export function isStripeWebhookConfigured() {
  return Boolean(env.stripe.secretKey && env.stripe.webhookSecret);
}

export function getServiceReadiness() {
  return {
    database: Boolean(env.mongoUri),
    auth: Boolean(env.betterAuthUrl && env.betterAuthSecret),
    ai: Boolean(env.geminiApiKey),
    payment: isStripeConfigured(),
    paymentWebhook: isStripeWebhookConfigured(),
    paymentProvider: "stripe",
  };
}
