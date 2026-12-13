import { describe, expect, it } from "vitest";
import { deviceNounOf, hasTerminalSurface, screenKindOf, usesPairedHostOnly } from "../../src/foundation/screenKind";

const desktop = screenKindOf({ os: "web", page: { outlore: {} } });
const browser = screenKindOf({ os: "web", page: {} });
const phone = screenKindOf({ os: "android", page: {} });
const unrendered = screenKindOf({ os: "web", page: undefined });

describe("the kind of screen", () => {
  it("is told from the platform first, since the phone has a page object too", () => {
    expect([desktop, browser, phone, unrendered]).toEqual(["desktop", "browser", "phone", "static"]);
    expect(screenKindOf({ os: "ios", page: undefined })).toBe("phone");
  });

  it("offers a terminal only where one can be drawn", () => {
    expect([desktop, browser, phone, unrendered].map(hasTerminalSurface)).toEqual([true, true, false, false]);
  });

  it("uses a paired host only where there is no local service", () => {
    expect([desktop, browser, phone, unrendered].map(usesPairedHostOnly)).toEqual([false, true, true, false]);
  });

  it("names the device it runs on", () => {
    expect([desktop, browser, phone, unrendered].map(deviceNounOf)).toEqual([
      "computer",
      "browser",
      "phone",
      "computer",
    ]);
  });
});
