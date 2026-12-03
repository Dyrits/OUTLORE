import type { RealmTheme } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import { hasThemeHistory, popThemeHistory, pushThemeHistory } from "../../../src/realms/appearance/themeHistory";

const one: RealmTheme = { _tag: "Classic", name: "One" };
const flexoki: RealmTheme = { _tag: "Classic", name: "Flexoki" };
const catppuccin: RealmTheme = { _tag: "Classic", name: "Catppuccin" };
const rosePine: RealmTheme = { _tag: "Classic", name: "RosePine" };

describe("tracking per-Realm theme Undo history", () => {
  it("keeps Undo entries isolated per (host, Realm) key so Undo never writes one Realm's theme into another", () => {
    let histories = pushThemeHistory({}, "host-a/iskios", one);
    histories = pushThemeHistory(histories, "host-b/iskios", flexoki);

    expect(hasThemeHistory(histories, "host-a/iskios")).toBe(true);
    expect(hasThemeHistory(histories, "host-b/iskios")).toBe(true);
    expect(hasThemeHistory(histories, "host-a/work")).toBe(false);

    const poppedWork = popThemeHistory(histories, "host-a/work");
    expect(poppedWork.theme).toBeNull();

    const poppedHostA = popThemeHistory(histories, "host-a/iskios");
    expect(poppedHostA.theme).toEqual(one);
    expect(hasThemeHistory(poppedHostA.histories, "host-a/iskios")).toBe(false);
    expect(hasThemeHistory(poppedHostA.histories, "host-b/iskios")).toBe(true);

    const poppedHostB = popThemeHistory(poppedHostA.histories, "host-b/iskios");
    expect(poppedHostB.theme).toEqual(flexoki);
    expect(hasThemeHistory(poppedHostB.histories, "host-b/iskios")).toBe(false);
  });

  it("caps each Realm's Undo stack to its limit in LIFO order", () => {
    let histories = pushThemeHistory({}, "local/iskios", one, 2);
    histories = pushThemeHistory(histories, "local/iskios", flexoki, 2);
    histories = pushThemeHistory(histories, "local/iskios", catppuccin, 2);
    histories = pushThemeHistory(histories, "local/iskios", rosePine, 2);

    const first = popThemeHistory(histories, "local/iskios");
    expect(first.theme).toEqual(rosePine);
    const second = popThemeHistory(first.histories, "local/iskios");
    expect(second.theme).toEqual(catppuccin);
    const third = popThemeHistory(second.histories, "local/iskios");
    expect(third.theme).toBeNull();
  });
});
