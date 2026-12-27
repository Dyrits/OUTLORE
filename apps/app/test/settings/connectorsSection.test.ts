import type { ConnectorCard, Settings } from "@outlore/contracts";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { ConnectorsSection } from "../../src/settings/connectorsSection";
import { connectHeldHost } from "../fixtures/heldHost";
import { buttonOf, fieldOf, mount, shows } from "../fixtures/mountedScreen";
import { hostSettings } from "../fixtures/settingsReads";
import { press, typeInto } from "../fixtures/standInPage";

// The Workshop's Connectors section: the catalog as tiles, and a page for each (connectors).

const connector = (id: string, name: string, state: ConnectorCard["state"], description: string) =>
  ({
    apps: [],
    description,
    id,
    isEnabled: state === "Ready",
    name,
    needs: null,
    notice: null,
    secretKinds: [],
    state,
    tools: [],
  }) as unknown as ConnectorCard;

const cards = [
  connector("github", "GitHub", "Ready", "Issues, pull requests and code"),
  connector("stripe", "Stripe", "NotInstalled", "Payments"),
];

const section = async () => {
  const host = await connectHeldHost({ reads: { ListConnectors: cards } });
  return mount(
    createElement(ConnectorsSection, {
      client: host.client,
      onPage: () => {},
      onSave: () => {},
      settings: hostSettings as unknown as Settings,
    }),
  );
};

describe("the Connectors section", () => {
  it("narrows the tiles to what is searched, and says when nothing matches", async () => {
    const page = await section();
    expect(buttonOf(page, "GitHub, Connected")).toBeDefined();
    typeInto(fieldOf(page, "Find a connector"), "pay");
    expect(() => buttonOf(page, "GitHub, Connected")).toThrow();
    expect(buttonOf(page, "Stripe, Add")).toBeDefined();
    typeInto(fieldOf(page, "Find a connector"), "zzz");
    expect(shows(page, "No connector matches.")).toBe(true);
  });

  it("opens a connector's page from its tile and goes back to all of them", async () => {
    const page = await section();
    press(buttonOf(page, "GitHub, Connected"));
    expect(shows(page, "Availability")).toBe(true);
    expect(() => fieldOf(page, "Find a connector")).toThrow();
    press(buttonOf(page, "← All connectors"));
    expect(fieldOf(page, "Find a connector")).toBeDefined();
  });

  it("keeps what was searched across a visit to a page", async () => {
    const page = await section();
    typeInto(fieldOf(page, "Find a connector"), "git");
    press(buttonOf(page, "GitHub, Connected"));
    press(buttonOf(page, "← All connectors"));
    expect(fieldOf(page, "Find a connector").value).toBe("git");
  });
});
