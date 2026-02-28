import { describe, it, expect, vi, beforeEach } from "vitest";

// These mock functions are defined outside vi.mock() so individual tests
// can control what they return via mockResolvedValue / mockRejectedValue.
const mockIssues = vi.fn();
const mockViewer = vi.fn();

// vi.mock() is hoisted to the top at runtime, so LinearClient is already
// replaced before src/linear.js creates its module-level client instance.
// We immediately provide a working implementation so the client isn't undefined.
vi.mock("@linear/sdk", () => ({
  LinearClient: vi.fn().mockImplementation(() => ({
    get viewer() { return mockViewer(); },
    issues: mockIssues,
  })),
}));

import { getRecentTickets } from "../src/linear.js";

describe("getRecentTickets", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.LINEAR_API_KEY = "test-key";
    // Default: authenticated user
    mockViewer.mockResolvedValue({ id: "user-123" });
  });

  // --- Successful run ---

  it("returns tickets updated in the last 24 hours", async () => {
    mockIssues.mockResolvedValue({
      nodes: [
        { identifier: "TAC-1", title: "Fix login bug", state: { name: "In Progress" }, url: "https://linear.app/TAC-1" },
        { identifier: "TAC-2", title: "Update docs", state: { name: "Todo" }, url: "https://linear.app/TAC-2" },
      ],
    });

    const tickets = await getRecentTickets();
    expect(tickets).toHaveLength(2);
    expect(tickets[0].identifier).toBe("TAC-1");
  });

  // --- Error cases ---

  it("throws if the Linear API call fails", async () => {
    mockIssues.mockRejectedValue(new Error("Linear API error"));

    await expect(getRecentTickets()).rejects.toThrow("Linear API error");
  });

  it("throws if authentication fails", async () => {
    mockViewer.mockRejectedValue(new Error("Authentication required"));

    await expect(getRecentTickets()).rejects.toThrow("Authentication required");
  });

  // --- Niche cases ---

  it("returns an empty array when no tickets were updated recently", async () => {
    mockIssues.mockResolvedValue({ nodes: [] });

    const tickets = await getRecentTickets();
    expect(tickets).toHaveLength(0);
  });

  it("handles tickets with no state gracefully", async () => {
    mockIssues.mockResolvedValue({
      nodes: [{ identifier: "TAC-3", title: "Orphan ticket", state: null, url: "https://linear.app/TAC-3" }],
    });

    const tickets = await getRecentTickets();
    expect(tickets[0].state).toBeNull();
  });

  it("handles tickets with special characters in the title", async () => {
    mockIssues.mockResolvedValue({
      nodes: [{ identifier: "TAC-4", title: 'Fix "quotes" & <brackets>', state: { name: "Todo" }, url: "https://linear.app/TAC-4" }],
    });

    const tickets = await getRecentTickets();
    expect(tickets[0].title).toBe('Fix "quotes" & <brackets>');
  });

  it("handles a large number of tickets without issue", async () => {
    const manyTickets = Array.from({ length: 100 }, (_, i) => ({
      identifier: `TAC-${i}`,
      title: `Ticket ${i}`,
      state: { name: "Todo" },
      url: `https://linear.app/TAC-${i}`,
    }));

    mockIssues.mockResolvedValue({ nodes: manyTickets });

    const tickets = await getRecentTickets();
    expect(tickets).toHaveLength(100);
  });
});
