import { RealmId } from "@outlore/contracts";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CrestPill } from "../../src/crest/crestPill";
import { crestPillStyles } from "../../src/crest/crestPillPreference";
import { crestLabelOf, crestPillRealmsOf } from "../../src/crest/crestPillRealms";
import { ThemeProvider } from "../../src/foundation/themeContext";

// What a Crest shows of a Realm that needs the owner, and of a watched host that is not reached (realm-workspaces
// task 56).

const renderThemed = (element: ReturnType<typeof createElement>): string =>
  renderToStaticMarkup(
    createElement(ThemeProvider, { look: "Dark", realmTheme: { _tag: "Classic", name: "One" } }, element),
  );

describe("marking the Realms that need the owner", () => {
  const card = {
    crest: { emblem: "compass", hue: 38 },
    hostId: "local",
    hostName: "Local",
    id: RealmId.make("iskios"),
    isReachable: true,
    look: "System" as const,
    name: "Iskios",
    position: 0,
    theme: { _tag: "Classic" as const, name: "Iskios" as const },
  };
  const work = { ...card, id: RealmId.make("work"), name: "Work" };
  const lab = { ...card, hostId: "lab", hostName: "Lab", isReachable: false, name: "Garden" };

  it("says needs you in the label of a Realm whose count is above zero, and of no other", () => {
    const needsOwner = new Map([
      ["local/iskios", 2],
      ["local/work", 0],
    ]);
    expect(crestPillRealmsOf([card, work], { hostFailures: new Map(), needsOwner }).map(crestLabelOf)).toEqual([
      "Iskios, needs you",
      "Work",
    ]);
  });

  it("gives the reason a watched host is not reached in the label of its dimmed Crest", () => {
    const hostFailures = new Map([["lab", "This computer is no longer paired with the host."]]);
    const entries = crestPillRealmsOf([card, lab], { hostFailures, needsOwner: new Map() });
    expect(entries.map(crestLabelOf)).toEqual([
      "Iskios — Local",
      "Garden — Lab (unreachable: This computer is no longer paired with the host)",
    ]);
  });

  for (const style of crestPillStyles) {
    it(`draws a dot on the Crest of a Realm that needs the owner, as ${style}`, () => {
      const realms = crestPillRealmsOf([card, work], {
        hostFailures: new Map(),
        needsOwner: new Map([["local/work", 1]]),
      });
      const markup = renderThemed(
        createElement(CrestPill, { activeKey: "local/iskios", onSelectRealm: () => {}, realms, style }),
      );
      expect(markup).toContain('aria-label="Work, needs you"');
      expect(markup.split('data-testid="crest-needs-owner"')).toHaveLength(2);
      expect(markup.indexOf('data-testid="crest-needs-owner"')).toBeGreaterThan(markup.indexOf("needs you"));
    });
  }
});
