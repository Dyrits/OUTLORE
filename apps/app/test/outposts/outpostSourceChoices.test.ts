import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { OutpostSourceChoices } from "../../src/outposts/outpostSourceChoices";

vi.mock("react-native", async () => await import("react-native-web"));

describe("choosing a new outpost source", () => {
  it("renders each source as a button with a description", () => {
    const markup = renderToStaticMarkup(createElement(OutpostSourceChoices, { onChoose: () => {} }));
    expect(markup.match(/role="button"/g)).toHaveLength(5);
    for (const label of ["New project", "Local folder", "Git URL", "GitHub repository", "Empty outpost"]) {
      expect(markup).toContain(`>${label}</`);
    }
    expect(markup).toContain("Create an outpost with no linked folder");
  });
});
