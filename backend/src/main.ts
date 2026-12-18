import app from "./app";

import mongoose from "mongoose";
import "dotenv/config";
import axios from "axios";
import { scheduleSubscriptionSweep } from "./cron/subscriptionSweep";

const { DB_HOST = "", PORT = 3000, VITE_BASE_URL, PROXY_SECRET } = process.env;

// Keeps a free-tier instance awake. The request has to go through the public
// URL, and carries the secret so the proxy gate lets it in.
const keepAlive = () => {
  setInterval(
    async () => {
      try {
        const response = await fetch(
          `${VITE_BASE_URL || "http://localhost:" + PORT}/ping`,
          { headers: { "x-proxy-secret": PROXY_SECRET ?? "" } },
        );
        console.log("🔄 Keep-alive:", response.status);
      } catch (error) {
        console.error("⚠️ Keep-alive request failed:", error);
      }
    },
    13 * 60 * 1000,
  );
};

mongoose
  .connect(DB_HOST)
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Database connection successful on port ${PORT}`);
      scheduleSubscriptionSweep();
      keepAlive();
    });
  })
  .catch((error: unknown) => {
    if (error instanceof Error) {
      console.error(error.message);
    } else {
      console.error("Unknown Error");
    }
    process.exit(1);
  });
