import { LinearClient } from "@linear/sdk";

const client = new LinearClient({ apiKey: process.env.LINEAR_API_KEY });

async function getRecentTickets() {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

  const me = await client.viewer;

  const issues = await client.issues({
    filter: {
      assignee: { id: { eq: me.id } },
      updatedAt: { gte: since },
    },
  });

  return issues.nodes;
}

export { getRecentTickets };
