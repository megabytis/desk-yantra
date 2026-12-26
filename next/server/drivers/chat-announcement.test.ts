import { describe, expect, it } from "vitest";
import { announcesAction } from "./chat-announcement.ts";

describe("announcesAction", () => {
  it("catches em-dash 'let me inspect' announcements from sarvam-105b", () => {
    expect(
      announcesAction("I'm working in the built-in browser tab. Apollo is already open and logged in — let me inspect the page and search for the two companies.")
    ).toBe(true);
  });

  it("catches 'Starting with ...' announcements without tool calls", () => {
    expect(
      announcesAction("I'm working in the built-in browser tab. Apollo is reachable now — let me resume the job hunt properly. Starting with profile & CSV load, plus live job board scan.")
    ).toBe(true);
  });

  it("does not nudge completed answers or questions for the user", () => {
    expect(announcesAction("Done. I checked both companies and updated applications.csv.")).toBe(false);
    expect(announcesAction("Should I send the draft to Siddharth?")).toBe(false);
    expect(announcesAction("Ready. Let me know once you sign in.")).toBe(false);
  });
});
