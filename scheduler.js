import "dotenv/config";
import cron from "node-cron";
import { run } from "./index.js";

// Runs every day at 8:00 AM local time.
// Cron format: second(optional) minute hour day-of-month month day-of-week
// "0 8 * * *" → at minute 0 of hour 8, every day.
const SCHEDULE = "0 8 * * *";

console.log("Standup scheduler started. Reports will run daily at 8:00 AM.");

cron.schedule(SCHEDULE, () => {
  console.log("Cron triggered — running standup reporter...");
  run();
});
