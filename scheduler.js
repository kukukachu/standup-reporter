import "dotenv/config";
import cron from "node-cron";
import { run } from "./index.js";

// Runs every weekday (Mon–Fri) at 8:00 AM local time.
// Cron format: second(optional) minute hour day-of-month month day-of-week
// "0 8 * * 1-5" → at minute 0 of hour 8, Monday through Friday.
const SCHEDULE = "0 8 * * 1-5";

console.log("Standup scheduler started. Reports will run weekdays at 8:00 AM.");

cron.schedule(SCHEDULE, () => {
  console.log("Cron triggered — running standup reporter...");
  run();
});
