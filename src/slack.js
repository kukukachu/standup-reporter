// We use the built-in fetch (available in Node 18+) to POST to Slack's
// Incoming Webhook URL. No extra SDK needed — Slack webhooks are just
// a simple HTTP POST with a JSON body.

async function sendSlackSummary(summary) {
  const webhookUrl = process.env.SLACK_WEBHOOK_URL;

  // Format today's date as M/D/YY (e.g. 2/26/26).
  const now = new Date();
  const date = `${now.getMonth() + 1}/${now.getDate()}/${String(now.getFullYear()).slice(-2)}`;

  // Format the message using Slack's "blocks" layout system.
  // Blocks give us nicer formatting than plain text — a bold header
  // at the top, then the summary body below it.
  const payload = {
    blocks: [
      {
        type: "header",
        text: {
          type: "plain_text",
          text: `Daily Standup Report - ${date}`,
        },
      },
      {
        type: "section",
        text: {
          type: "mrkdwn",
          // Slack uses its own markdown dialect ("mrkdwn") — it's similar
          // to standard markdown but not identical. Claude's output uses
          // standard markdown so it will mostly render correctly.
          text: summary,
        },
      },
    ],
  };

  const response = await fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`Slack webhook failed with status ${response.status}`);
  }

  console.log("Standup summary sent to Slack.");
}

// Sends a "no tickets" notice so you can tell the script ran successfully
// but had nothing to report, rather than seeing silence in the channel.
async function sendSlackNoTickets() {
  const webhookUrl = process.env.SLACK_WEBHOOK_URL;

  const now = new Date();
  const date = `${now.getMonth() + 1}/${now.getDate()}/${String(now.getFullYear()).slice(-2)}`;

  const payload = {
    blocks: [
      {
        type: "header",
        text: {
          type: "plain_text",
          text: `Daily Standup Report - ${date}`,
        },
      },
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: "No Linear tickets were updated in the last 24 hours.",
        },
      },
    ],
  };

  const response = await fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`Slack webhook failed with status ${response.status}`);
  }

  console.log("No-tickets notice sent to Slack.");
}

// Sends an error alert to Slack when the script fails.
// Kept separate from sendSlackSummary so it can be called independently
// in the catch block, even if the main flow never completed.
async function sendSlackError(errorMessage) {
  // Currently uses the same webhook as sendSlackSummary (same Slack channel).
  // To route errors to a dedicated channel in the future:
  //   1. Create a new Incoming Webhook in Slack for the error channel.
  //   2. Add SLACK_ERROR_WEBHOOK_URL to your .env file.
  //   3. Change the line below to: process.env.SLACK_ERROR_WEBHOOK_URL
  const webhookUrl = process.env.SLACK_WEBHOOK_URL;

  const payload = {
    blocks: [
      {
        type: "header",
        text: {
          type: "plain_text",
          text: "⚠️ Standup Reporter Failed",
        },
      },
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: `*Error:* ${errorMessage}\n\nCheck CloudWatch logs for details.`,
        },
      },
    ],
  };

  const response = await fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    // If Slack itself fails, log to console — nothing else we can do at this point.
    console.error(`Failed to send Slack error alert: ${response.status}`);
  }
}

export { sendSlackSummary, sendSlackNoTickets, sendSlackError };
