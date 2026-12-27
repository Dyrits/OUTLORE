import type { ConnectorCard } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import { connectorTileOf, isConnectorSought } from "../../src/connectors";

// What a connector's tile says, and what the search box finds (connectors).

describe("a connector's tile", () => {
  it("names each state on its tile, and finds a connector by its name or what it does", () => {
    const tile = (state: ConnectorCard["state"]) => connectorTileOf({ state });
    expect(tile("Ready")).toEqual({ isDone: true, isStep: false, label: "Connected" });
    expect(tile("NeedsConnecting")).toEqual({ isDone: false, isStep: true, label: "Connect" });
    expect(tile("NotInstalled")).toEqual({ isDone: false, isStep: true, label: "Add" });
    expect(tile("NeedsMac")).toEqual({ isDone: false, isStep: false, label: "Needs a Mac" });
    expect(tile("Removing")).toEqual({ isDone: false, isStep: false, label: "Being removed" });
    const github = { description: "Issues and code", name: "GitHub" };
    expect(isConnectorSought(github, "  git ")).toBe(true);
    expect(isConnectorSought(github, "ISSUES")).toBe(true);
    expect(isConnectorSought(github, "stripe")).toBe(false);
    expect(isConnectorSought(github, "")).toBe(true);
  });
});
