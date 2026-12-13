import { describe, expect, it } from "vitest";
import { deviceNounOf, hasTerminalSurface, isPairedHostOnly, screenKindOf } from "../../src/foundation/screenKind";

const desktop = screenKindOf({ os: "web", page: { outlore: {} } });
const browser = screenKindOf({ os: "web", page: {} });
const phone = screenKindOf({ os: "android", page: {} });
const unrendered = screenKindOf({ os: "web", page: null });

describe("deciding the kind of screen", () => {
  it("reads the platform before the page object because the phone defines window too", () => {
    expect([desktop, browser, phone, unrendered]).toEqual(["desktop", "browser", "phone", "static"]);
    expect(screenKindOf({ os: "ios", page: null })).toBe("phone");
  });

  it("offers a terminal only on screens that can draw one", () => {
    expect([desktop, browser, phone, unrendered].map(hasTerminalSurface)).toEqual([true, true, false, false]);
  });

  it("marks paired-host-only screens where no local service runs", () => {
    expect([desktop, browser, phone, unrendered].map(isPairedHostOnly)).toEqual([false, true, true, false]);
  });

  it("names the device each screen kind runs on", () => {
    expect([desktop, browser, phone, unrendered].map(deviceNounOf)).toEqual([
      "computer",
      "browser",
      "phone",
      "computer",
    ]);
  });
});
