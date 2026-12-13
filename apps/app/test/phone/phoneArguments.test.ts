import { describe, expect, it } from "vitest";
import { clipboardTextOf, notificationOf, openingOf } from "../../src/phone/phoneArguments";

describe("decoding phone tool arguments", () => {
  it("accepts the text to put on the clipboard", () => {
    expect(clipboardTextOf({ text: "hello" })).toEqual({ _tag: "Valid", value: "hello" });
  });

  it("reports when clipboard text is missing", () => {
    expect(clipboardTextOf({})).toEqual({
      _tag: "Invalid",
      reason: "The call needs the text to put on the clipboard.",
    });
  });

  it("defaults a blank notification title to Outlore and keeps a given title", () => {
    expect(notificationOf({ text: "done", title: "  " })).toEqual({
      _tag: "Valid",
      value: { text: "done", title: "Outlore" },
    });
    expect(notificationOf({ text: "done", title: " Build " })).toEqual({
      _tag: "Valid",
      value: { text: "done", title: "Build" },
    });
  });

  it("reports when notification text is missing", () => {
    expect(notificationOf({ title: "Build" })).toEqual({
      _tag: "Invalid",
      reason: "The call needs the notification's text.",
    });
  });

  it("prefers the link over the app name when both are given", () => {
    expect(openingOf({ app: "maps", url: " https://a.dev " })).toEqual({
      _tag: "Valid",
      value: { _tag: "Link", url: "https://a.dev" },
    });
  });

  it("falls back to the app name when no link is given", () => {
    expect(openingOf({ app: "maps" })).toEqual({ _tag: "Valid", value: { _tag: "App", name: "maps" } });
  });

  it("rejects an opening request with neither link nor app name", () => {
    expect(openingOf({ url: " " })._tag).toBe("Invalid");
  });
});
