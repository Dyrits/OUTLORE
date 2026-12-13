import { describe, expect, it } from "vitest";
import { clipboardTextOf, notificationOf, openingOf } from "../../src/phone/phoneArguments";

describe("what a phone tool's arguments give", () => {
  it("takes the clipboard's text, and says what is missing", () => {
    expect(clipboardTextOf({ text: "hello" })).toEqual({ _tag: "Valid", value: "hello" });
    expect(clipboardTextOf({})).toEqual({
      _tag: "Invalid",
      reason: "The call needs the text to put on the clipboard.",
    });
  });

  it("titles a notification Outlore when the thread gives no title", () => {
    expect(notificationOf({ text: "done", title: "  " })).toEqual({
      _tag: "Valid",
      value: { text: "done", title: "Outlore" },
    });
  });

  it("opens the link before the app, and needs one of them", () => {
    expect(openingOf({ app: "maps", url: " https://a.dev " })).toEqual({
      _tag: "Valid",
      value: { _tag: "Link", url: "https://a.dev" },
    });
    expect(openingOf({ app: "maps" })).toEqual({ _tag: "Valid", value: { _tag: "App", name: "maps" } });
    expect(openingOf({ url: " " })._tag).toBe("Invalid");
  });
});
