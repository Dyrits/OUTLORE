import { createElement } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { useChooserEntry } from "../../src/shell/quickOpen/useChooserEntry";
import { createStandInRoot, type StandInRoot } from "../fixtures/standInRoot";

const roots: StandInRoot[] = [];

afterEach(() => {
  for (const root of roots.splice(0)) root.unmount();
});

function Probe({ isChoosing, onEnter }: { isChoosing: boolean; onEnter: () => void }) {
  useChooserEntry(isChoosing, onEnter);
  return null;
}

const mountChooser = () => {
  const root = createStandInRoot();
  roots.push(root);
  let entries = 0;
  const show = (isChoosing: boolean) =>
    root.render(
      createElement(Probe, {
        isChoosing,
        onEnter: () => {
          entries += 1;
        },
      }),
    );
  return { entriesOf: () => entries, show };
};

describe("entering the Outpost chooser", () => {
  it("prepares the window once on each entry", () => {
    const { entriesOf, show } = mountChooser();
    show(false);
    show(true);
    show(true);
    expect(entriesOf()).toBe(1);
    show(false);
    show(true);
    expect(entriesOf()).toBe(2);
  });

  it("leaves the window alone while no Outpost is being chosen", () => {
    const { entriesOf, show } = mountChooser();
    show(false);
    show(false);
    expect(entriesOf()).toBe(0);
  });
});
