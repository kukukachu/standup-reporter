import Anthropic from "@anthropic-ai/sdk";

// Create a single shared Anthropic client using the API key from .env.
// We do this once at the top rather than inside the function so it isn't
// recreated on every call.
const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

async function generateStandupSummary(tickets) {
  // Format the ticket array into a simple readable list for the prompt.
  // Claude works best with clearly structured text rather than raw JSON objects,
  // so we convert each ticket into a human-readable line.
  const ticketList = tickets
    .map((t) => `- [${t.identifier}] ${t.title} (Status: ${t.status})`)
    .join("\n");

  // Send the ticket list to Claude and ask it to generate a standup summary.
  // - model: claude-sonnet-4-6 is the latest capable model, good balance of
  //   speed and quality for this kind of summarization task.
  // - max_tokens: caps the response length so we don't get an essay — 1024 is
  //   plenty for a short standup.
  // - messages: this is the conversation we're sending. We use the "user" role
  //   because we're giving Claude instructions, just like a user would.
  const message = await client.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 1024,
    messages: [
      {
        role: "user",
        // The prompt explains the context (standup), provides the ticket data,
        // and tells Claude exactly what format we want back (Yesterday/Today/Blockers).
        // Being specific about format here means the output is consistent every day.
        // We ask Claude to use Slack's mrkdwn format specifically:
        // - *bold* instead of **bold**
        // - No ## headings (Slack doesn't render them in message text)
        // - Section labels written as plain bold text instead
        content: `You are helping generate a daily standup summary. Based on the following Linear tickets that were updated in the last 24 hours, write a concise standup report with three sections: "Yesterday" (what was worked on), "Today" (what's planned next), and "Blockers" (any blockers, or "None" if there aren't any).

Tickets:
${ticketList}

Format the output using Slack mrkdwn:
- Use *bold* for section labels (e.g. *Yesterday*)
- Do not use ## headings
- Keep it short and professional, like something you'd say in a real standup meeting.`,
      },
    ],
  });

  // The API returns an array of content blocks. We always want the first one,
  // which contains the text response.
  return message.content[0].text;
}

export { generateStandupSummary };
