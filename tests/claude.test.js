import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@anthropic-ai/sdk", () => ({
  default: vi.fn(),
}));

import Anthropic from "@anthropic-ai/sdk";
import { generateStandupSummary } from "../src/claude.js";

// Reusable sample tickets used across multiple tests.
const sampleTickets = [
  { identifier: "TAC-1", title: "Fix login bug", status: "In Progress" },
  { identifier: "TAC-2", title: "Update docs", status: "Todo" },
];

describe("generateStandupSummary", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.ANTHROPIC_API_KEY = "test-key";
  });

  // --- Successful run ---

  it("returns a standup summary string from Claude", async () => {
    Anthropic.mockImplementation(() => ({
      messages: {
        create: vi.fn().mockResolvedValue({
          content: [{ text: "*Yesterday*\nWorked on TAC-1.\n\n*Today*\nContinue TAC-1.\n\n*Blockers*\nNone" }],
        }),
      },
    }));

    const summary = await generateStandupSummary(sampleTickets);
    expect(typeof summary).toBe("string");
    expect(summary).toContain("Yesterday");
    expect(summary).toContain("Today");
    expect(summary).toContain("Blockers");
  });

  // --- Error cases ---

  it("throws if the Claude API call fails", async () => {
    Anthropic.mockImplementation(() => ({
      messages: {
        create: vi.fn().mockRejectedValue(new Error("Claude API error")),
      },
    }));

    await expect(generateStandupSummary(sampleTickets)).rejects.toThrow("Claude API error");
  });

  it("throws if the API returns no content", async () => {
    Anthropic.mockImplementation(() => ({
      messages: {
        create: vi.fn().mockResolvedValue({ content: [] }),
      },
    }));

    // Accessing content[0].text on an empty array will throw a TypeError.
    await expect(generateStandupSummary(sampleTickets)).rejects.toThrow();
  });

  it("throws on rate limit error (429)", async () => {
    Anthropic.mockImplementation(() => ({
      messages: {
        create: vi.fn().mockRejectedValue(new Error("429 rate limit exceeded")),
      },
    }));

    await expect(generateStandupSummary(sampleTickets)).rejects.toThrow("429");
  });

  it("throws on insufficient credits error", async () => {
    Anthropic.mockImplementation(() => ({
      messages: {
        create: vi.fn().mockRejectedValue(new Error("Your credit balance is too low")),
      },
    }));

    await expect(generateStandupSummary(sampleTickets)).rejects.toThrow("credit balance");
  });

  // --- Niche cases ---

  it("handles a single ticket correctly", async () => {
    Anthropic.mockImplementation(() => ({
      messages: {
        create: vi.fn().mockResolvedValue({
          content: [{ text: "*Yesterday*\nWorked on TAC-1.\n\n*Today*\nContinue TAC-1.\n\n*Blockers*\nNone" }],
        }),
      },
    }));

    const summary = await generateStandupSummary([sampleTickets[0]]);
    expect(typeof summary).toBe("string");
  });

  it("handles tickets with Unknown status", async () => {
    const ticketsWithUnknownStatus = [
      { identifier: "TAC-5", title: "Mystery ticket", status: "Unknown" },
    ];

    Anthropic.mockImplementation(() => ({
      messages: {
        create: vi.fn().mockResolvedValue({
          content: [{ text: "*Yesterday*\nLooked at TAC-5.\n\n*Today*\nInvestigate further.\n\n*Blockers*\nNone" }],
        }),
      },
    }));

    const summary = await generateStandupSummary(ticketsWithUnknownStatus);
    expect(typeof summary).toBe("string");
  });
});
