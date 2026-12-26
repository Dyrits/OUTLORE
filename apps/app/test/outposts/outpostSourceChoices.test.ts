import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { OutpostSourceChoices } from "../../src/outposts/outpostSourceChoices";
import { mount } from "../fixtures/mountedScreen";
import { propsOf } from "../fixtures/standInPage";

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

  it("takes the sources out of the tab order while the outpost is being made", () => {
    const markup = renderToStaticMarkup(
      createElement(OutpostSourceChoices, { chosen: "Git", computer: "Studio", isDisabled: true, onChoose: () => {} }),
    );
    expect(markup.match(/tabindex="-1"/g)).toHaveLength(4);
    expect(markup).not.toContain('tabindex="0"');
  });

  it("gives the sources no keys while the outpost is being made", async () => {
    const page = await mount(
      createElement(OutpostSourceChoices, { chosen: "Git", computer: "Studio", isDisabled: true, onChoose: () => {} }),
    );
    const [group] = page.select((element) => element.getAttribute("role") === "radiogroup");
    expect(group === undefined ? "no group" : propsOf(group).onKeyDown).toBeUndefined();
  });
});
