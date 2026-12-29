import Stripe from "stripe";
import { env, isStripeConfigured } from "./env.js";

let stripeInstance = null;

/**
 * Returns a lazily initialized Stripe client or null if STRIPE_SECRET_KEY
 * is not yet configured. Never initializes Stripe with fake credentials
 * and never crashes server startup when credentials are absent.
 */
export function getStripeClient() {
  if (!isStripeConfigured()) {
    return null;
  }

  if (!stripeInstance) {
    stripeInstance = new Stripe(env.stripe.secretKey, {
      appInfo: {
        name: "CareSync Telehealth Platform",
        version: "1.0.0",
      },
    });
  }

  return stripeInstance;
}

export const STRIPE_WEBHOOK_EVENTS = Object.freeze([
  "checkout.session.completed",
  "checkout.session.expired",
  "checkout.session.async_payment_failed",
  "charge.refunded",
]);
