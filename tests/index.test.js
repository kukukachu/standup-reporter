import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock all dependencies before the module is imported so the module-level
// client instances (Linear, Anthropic, etc.) are never created for real.
vi.mock("../src/linear.js", () => ({ getRecentTickets: vi.fn() }));
vi.mock("../src/claude.js", () => ({ generateStandupSummary: vi.fn() }));
vi.mock("../src/slack.js", () => ({
  sendSlackSummary: vi.fn(),
  sendSlackNoTickets: vi.fn(),
  sendSlackError: vi.fn(),
}));
vi.mock("../src/logger.js", () => ({ createLogger: vi.fn() }));

import { run } from "../index.js";
import { getRecentTickets } from "../src/linear.js";
import { generateStandupSummary } from "../src/claude.js";
import { sendSlackSummary, sendSlackNoTickets, sendSlackError } from "../src/slack.js";
import { createLogger } from "../src/logger.js";

// A minimal ticket that passes through the state-resolution loop in main().
// ticket.state is awaited, so it must be a Promise (mirrors the Linear SDK).
const stubTicket = {
  identifier: "TAC-1",
  title: "Fix login bug",
  state: Promise.resolve({ name: "In Progress" }),
  url: "https://linear.app/TAC-1",
};

const mockLogger = { log: vi.fn(), error: vi.fn() };

describe("run — failure simulation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    createLogger.mockResolvedValue(mockLogger);
    // Prevent process.exit(1) from actually killing the test runner.
    vi.spyOn(process, "exit").mockImplementation(() => {});
  });

  // --- Failure → Slack error alert (the "success" path for error handling) ---

  it("sends a Slack error alert when the Linear API fails", async () => {
    getRecentTickets.mockRejectedValue(new Error("Linear API failed"));

    await run();

    expect(sendSlackError).toHaveBeenCalledWith("Linear API failed");
  });

  it("sends a Slack error alert when the Claude API fails", async () => {
    getRecentTickets.mockResolvedValue([stubTicket]);
    generateStandupSummary.mockRejectedValue(new Error("Claude API failed"));

    await run();

    expect(sendSlackError).toHaveBeenCalledWith("Claude API failed");
  });

  it("sends a Slack error alert when the Slack summary post fails", async () => {
    getRecentTickets.mockResolvedValue([stubTicket]);
    generateStandupSummary.mockResolvedValue("*Yesterday*\nFixed a bug.");
    sendSlackSummary.mockRejectedValue(new Error("Slack webhook failed with status 500"));

    await run();

    expect(sendSlackError).toHaveBeenCalledWith("Slack webhook failed with status 500");
  });

  it("exits with code 1 after sending the error alert", async () => {
    getRecentTickets.mockRejectedValue(new Error("Something broke"));

    await run();

    expect(process.exit).toHaveBeenCalledWith(1);
  });

  // --- Successful run — error alert should NOT fire ---

  it("sends a no-tickets notice when there are no recent tickets", async () => {
    getRecentTickets.mockResolvedValue([]);

    await run();

    expect(sendSlackNoTickets).toHaveBeenCalledOnce();
    expect(sendSlackError).not.toHaveBeenCalled();
  });
});
