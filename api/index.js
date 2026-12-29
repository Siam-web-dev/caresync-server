import { connectDb, ensureIndexes } from "../src/config/db.js";
import { createApp } from "../src/app.js";

const app = createApp();
let initialized = false;

export default async function handler(req, res) {
  if (!initialized) {
    await connectDb();
    await ensureIndexes();
    initialized = true;
  }
  return app(req, res);
}
