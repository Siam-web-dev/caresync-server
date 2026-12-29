import { rateLimit } from "express-rate-limit";

const jsonLimitHandler = (_req, res) => {
  res.status(429).json({
    success: false,
    message: "Too many requests. Please try again later.",
    errors: [],
  });
};

export const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: jsonLimitHandler,
});

export const aiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({
      success: false,
      message: "AI assistant request limit reached. Please wait a few minutes.",
      errors: [],
    });
  },
});

export const contactLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({
      success: false,
      message: "Too many contact submissions. Please try again later.",
      errors: [],
    });
  },
});
