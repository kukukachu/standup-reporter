import "dotenv/config";
import { fileURLToPath } from "url";
import { getRecentTickets } from "./src/linear.js";
import { generateStandupSummary } from "./src/claude.js";
import { sendSlackSummary, sendSlackNoTickets, sendSlackError } from "./src/slack.js";
import { createLogger } from "./src/logger.js";

async function main() {
  // Create a logger for this run. All log() calls go to both the console
  // and CloudWatch under a timestamped log stream.
  const logger = await createLogger();

  const startTime = Date.now();
  await logger.log("Standup reporter started.");

  const tickets = await getRecentTickets();

  if (tickets.length === 0) {
    await logger.log("No tickets updated in the last 24 hours.");
    await sendSlackNoTickets();
    return;
  }

  // Resolve the status for each ticket (requires an extra API call per ticket)
  // and build a plain object so we can pass clean data to Claude.
  const ticketData = [];
  for (const ticket of tickets) {
    const state = await ticket.state;
    ticketData.push({
      identifier: ticket.identifier,
      title: ticket.title,
      status: state?.name ?? "Unknown",
      url: ticket.url,
    });
  }

  await logger.log(`Fetched ${ticketData.length} ticket(s) from Linear.`);

  const summary = await generateStandupSummary(ticketData);
  await logger.log("Summary generated successfully.");

  await sendSlackSummary(summary);
  await logger.log("Slack message sent successfully.");

  const duration = ((Date.now() - startTime) / 1000).toFixed(1);
  await logger.log(`Standup reporter completed. Duration: ${duration}s`);
}

// run() wraps main() with the top-level error handler. Exported so tests
// can call it directly and verify that failures trigger a Slack error alert.
export async function run() {
  try {
    await main();
  } catch (err) {
    console.error("Fatal error:", err.message);
    // Attempt to send a Slack alert so you know the script failed even
    // if you're not watching the terminal or CloudWatch.
    await sendSlackError(err.message);
    process.exit(1);
  }
}

// Only auto-run when this file is executed directly (e.g. `node index.js`).
// Skipped when imported by tests so importing doesn't trigger a real run.
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  run();
}
