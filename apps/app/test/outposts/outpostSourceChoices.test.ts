import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { OutpostSourceChoices } from "../../src/outposts/outpostSourceChoices";

vi.mock("react-native", async () => await import("react-native-web"));

describe("choosing a new outpost source", () => {
  it("renders the four sources as one choice, the chosen one checked", () => {
    const markup = renderToStaticMarkup(
      createElement(OutpostSourceChoices, { chosen: "Git", computer: "Studio", onChoose: () => {} }),
    );
    expect(markup.match(/role="radio"/g)).toHaveLength(4);
    expect(markup.match(/aria-checked="true"/g)).toHaveLength(1);
    for (const label of ["Local folder", "Git repository", "New project", "No folder"]) {
      expect(markup).toContain(`>${label}</`);
    }
    expect(markup).toContain("Use a folder that is already on Studio");
  });
});
