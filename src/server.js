import { env, validateEnv } from "./config/env.js";
import { connectDb, ensureIndexes, closeDb } from "./config/db.js";
import { createApp } from "./app.js";

async function startServer() {
  validateEnv();

  await connectDb();
  await ensureIndexes();

  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(`CareSync server running on port ${env.port} (${env.nodeEnv})`);
  });

  const shutdown = async (signal) => {
    console.log(`Received ${signal}. Shutting down gracefully...`);
    server.close(async () => {
      await closeDb();
      process.exit(0);
    });
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

startServer().catch((err) => {
  console.error("Failed to start CareSync server:", err.message);
  process.exit(1);
});
