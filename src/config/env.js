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

function parseUrls(raw) {
  return String(raw || "")
    .split(",")
    .map((u) => u.trim().replace(/\/+$/, ""))
    .filter(Boolean);
}

const isProd = process.env.NODE_ENV === "production";
const clientUrls = parseUrls(process.env.CLIENT_URL);
const authUrls = parseUrls(process.env.BETTER_AUTH_URL);
const pickPrimary = (list, fallback) =>
  (isProd ? list.find((u) => !u.includes("localhost")) : list[0]) ||
  list[0] ||
  fallback;

export const env = {
  port: Number(process.env.PORT) || 8000,
  nodeEnv: process.env.NODE_ENV || "development",
  isProduction: isProd,
  clientUrl: pickPrimary(clientUrls, "http://localhost:3000"),
  clientUrls: clientUrls.length ? clientUrls : ["http://localhost:3000"],
  mongoUri: process.env.MONGODB_URL || process.env.MONGODB_URI || "",
  betterAuthSecret: process.env.BETTER_AUTH_SECRET || "",
  betterAuthUrl: pickPrimary(authUrls, "http://localhost:3000"),
  betterAuthUrls: authUrls.length ? authUrls : ["http://localhost:3000"],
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
