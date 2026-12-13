import { describe, expect, it } from "vitest";
import { isOpenableLink, phoneAppOpeningOf } from "../../src/phone/phoneApps";

describe("what a thread may ask the phone to open", () => {
  it("opens web, mail, call, text and map links, whatever their case", () => {
    for (const url of ["https://a.dev", "HTTP://a.dev", "mailto:a@b.dev", "tel:123", "sms:123", " geo:0,0 "]) {
      expect(isOpenableLink(url), url).toBe(true);
    }
  });

  it("refuses the links that reach into the phone or run code, and bare text", () => {
    for (const url of ["intent://x", "content://x", "file:///etc", "javascript:alert(1)", "example.dev", ""]) {
      expect(isOpenableLink(url), url).toBe(false);
    }
  });

  it("opens an app only by a name it knows", () => {
    expect(phoneAppOpeningOf("  Maps ")).toEqual({ _tag: "Url", url: "geo:0,0" });
    expect(phoneAppOpeningOf("constructor")).toBeNull();
  });
});
