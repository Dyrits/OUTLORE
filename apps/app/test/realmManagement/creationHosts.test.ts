import { HostId } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import { creationHostsOf } from "../../src/realmManagement/realmCreationRules";

const hosts = [{ id: HostId.make("studio"), name: "Studio Mac" }];

describe("listing the hosts a Realm can be created on", () => {
  it("names this computer by its own name, ahead of the paired hosts", () => {
    expect(creationHostsOf({ computerName: "Laptop", hasLocalComputer: true, hosts })).toEqual([
      { key: "local", label: "Laptop (this computer)", name: "Laptop" },
      { key: "studio", label: "Studio Mac", name: "Studio Mac" },
    ]);
  });

  it("offers only paired hosts where there is no computer of its own, as in a browser", () => {
    expect(creationHostsOf({ computerName: "Browser", hasLocalComputer: false, hosts })).toEqual([
      { key: "studio", label: "Studio Mac", name: "Studio Mac" },
    ]);
  });
});
