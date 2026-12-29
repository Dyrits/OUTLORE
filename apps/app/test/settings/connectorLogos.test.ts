import { describe, expect, it } from "vitest";
import { connectorLogos } from "../../src/settings/connectorLogos";

// Read by the runner and not imported for its types: the service's sources are typed against Node, which the app is not.
const catalog = import.meta.glob<ReadonlyArray<{ readonly id: string }>>(
  ["../../../../packages/service/src/connectors/catalogEntries.ts"],
  {
    eager: true,
    import: "defaultCatalog",
  },
);

describe("connectorLogos", () => {
  it("has a logo for every service of the catalog and none for a service that is not in it", () => {
    const offered = Object.values(catalog)
      .flat()
      .map((entry) => entry.id);

    expect(Object.keys(connectorLogos).sort()).toEqual(offered.sort());
  });
});
