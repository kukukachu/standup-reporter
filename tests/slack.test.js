import { describe, it, expect, vi, beforeEach } from "vitest";
import { sendSlackSummary, sendSlackNoTickets, sendSlackError } from "../src/slack.js";

// Mock the global fetch so we never make real HTTP requests in tests.
// We replace it with a vi.fn() that we control in each test.
const mockFetch = vi.fn();
vi.stubGlobal("fetch", mockFetch);

describe("sendSlackSummary", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.SLACK_WEBHOOK_URL = "https://hooks.slack.com/test";
  });

  // --- Successful run ---

  it("posts the summary to the Slack webhook", async () => {
    mockFetch.mockResolvedValue({ ok: true });

    await sendSlackSummary("*Yesterday*\nDid stuff.\n\n*Today*\nMore stuff.\n\n*Blockers*\nNone");

    expect(mockFetch).toHaveBeenCalledOnce();
    expect(mockFetch).toHaveBeenCalledWith(
      "https://hooks.slack.com/test",
      expect.objectContaining({ method: "POST" })
    );
  });

  it("includes the date in the header", async () => {
    mockFetch.mockResolvedValue({ ok: true });

    await sendSlackSummary("test summary");

    const body = JSON.parse(mockFetch.mock.calls[0][1].body);
    const header = body.blocks[0].text.text;
    // Header should match "Daily Standup Report - M/D/YY" format.
    expect(header).toMatch(/Daily Standup Report - \d{1,2}\/\d{1,2}\/\d{2}/);
  });

  it("includes the summary text in the message body", async () => {
    mockFetch.mockResolvedValue({ ok: true });

    await sendSlackSummary("*Yesterday*\nFixed a bug.");

    const body = JSON.parse(mockFetch.mock.calls[0][1].body);
    const section = body.blocks[1].text.text;
    expect(section).toContain("Fixed a bug.");
  });

  // --- Error cases ---

  it("throws if the webhook returns a non-ok response", async () => {
    mockFetch.mockResolvedValue({ ok: false, status: 400 });

    await expect(sendSlackSummary("test")).rejects.toThrow("400");
  });

  it("throws if fetch itself fails (e.g. network error)", async () => {
    mockFetch.mockRejectedValue(new Error("Network error"));

    await expect(sendSlackSummary("test")).rejects.toThrow("Network error");
  });
});

describe("sendSlackNoTickets", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.SLACK_WEBHOOK_URL = "https://hooks.slack.com/test";
  });

  // --- Successful run ---

  it("posts a no-tickets notice to the Slack webhook", async () => {
    mockFetch.mockResolvedValue({ ok: true });

    await sendSlackNoTickets();

    expect(mockFetch).toHaveBeenCalledOnce();
    expect(mockFetch).toHaveBeenCalledWith(
      "https://hooks.slack.com/test",
      expect.objectContaining({ method: "POST" })
    );
  });

  it("includes the date in the header", async () => {
    mockFetch.mockResolvedValue({ ok: true });

    await sendSlackNoTickets();

    const body = JSON.parse(mockFetch.mock.calls[0][1].body);
    expect(body.blocks[0].text.text).toMatch(/Daily Standup Report - \d{1,2}\/\d{1,2}\/\d{2}/);
  });

  it("body states that no tickets were updated", async () => {
    mockFetch.mockResolvedValue({ ok: true });

    await sendSlackNoTickets();

    const body = JSON.parse(mockFetch.mock.calls[0][1].body);
    expect(body.blocks[1].text.text).toContain("No Linear tickets were updated");
  });

  // --- Error cases ---

  it("throws if the webhook returns a non-ok response", async () => {
    mockFetch.mockResolvedValue({ ok: false, status: 400 });

    await expect(sendSlackNoTickets()).rejects.toThrow("400");
  });
});

describe("sendSlackError", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.SLACK_WEBHOOK_URL = "https://hooks.slack.com/test";
  });

  // --- Successful run ---

  it("posts an error alert to the Slack webhook", async () => {
    mockFetch.mockResolvedValue({ ok: true });

    await sendSlackError("Something went wrong");

    expect(mockFetch).toHaveBeenCalledOnce();
    expect(mockFetch).toHaveBeenCalledWith(
      "https://hooks.slack.com/test",
      expect.objectContaining({ method: "POST" })
    );
  });

  it("uses SLACK_WEBHOOK_URL — the same channel as the summary", async () => {
    // Both sendSlackSummary and sendSlackError currently use SLACK_WEBHOOK_URL.
    // If you want errors in a separate channel, swap this var for
    // SLACK_ERROR_WEBHOOK_URL in slack.js (see comment there).
    mockFetch.mockResolvedValue({ ok: true });
    process.env.SLACK_WEBHOOK_URL = "https://hooks.slack.com/specific-url";

    await sendSlackError("test error");

    expect(mockFetch).toHaveBeenCalledWith(
      "https://hooks.slack.com/specific-url",
      expect.anything()
    );
  });

  it("header block contains 'Standup Reporter Failed'", async () => {
    mockFetch.mockResolvedValue({ ok: true });

    await sendSlackError("Something went wrong");

    const body = JSON.parse(mockFetch.mock.calls[0][1].body);
    expect(body.blocks[0].text.text).toContain("Standup Reporter Failed");
  });

  it("body includes the *Error:* prefix and the error message", async () => {
    mockFetch.mockResolvedValue({ ok: true });

    await sendSlackError("Linear API timed out");

    const body = JSON.parse(mockFetch.mock.calls[0][1].body);
    const section = body.blocks[1].text.text;
    expect(section).toContain("*Error:*");
    expect(section).toContain("Linear API timed out");
  });

  it("body references CloudWatch logs for debugging", async () => {
    mockFetch.mockResolvedValue({ ok: true });

    await sendSlackError("Something went wrong");

    const body = JSON.parse(mockFetch.mock.calls[0][1].body);
    expect(body.blocks[1].text.text).toContain("CloudWatch");
  });

  // --- Niche cases ---

  it("does not throw if the Slack webhook returns a non-ok response", async () => {
    // If we're already in an error state and Slack also fails, we should
    // log to console but not throw — otherwise we'd mask the original error.
    mockFetch.mockResolvedValue({ ok: false, status: 500 });

    await expect(sendSlackError("original error")).resolves.not.toThrow();
  });

  it("throws if fetch itself fails with a network error", async () => {
    // A total network failure (fetch rejects) is not silently swallowed —
    // it propagates so the caller knows Slack was unreachable.
    mockFetch.mockRejectedValue(new Error("Network error"));

    await expect(sendSlackError("original error")).rejects.toThrow("Network error");
  });
});
