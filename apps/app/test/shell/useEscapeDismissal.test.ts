import { createElement } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { useEscapeDismissal } from "../../src/shell/realmSidebar/useEscapeKey";
import { createStandInRoot, type StandInRoot } from "../fixtures/standInRoot";

const roots: StandInRoot[] = [];

afterEach(() => {
  for (const root of roots.splice(0)) root.unmount();
  Reflect.deleteProperty(globalThis, "document");
});

type Listener = (event: { readonly key: string; readonly stopPropagation: () => void }) => void;
type Trigger = { readonly current: { readonly focus: () => void } };

function Probe({ onClose, trigger }: { onClose: () => void; trigger: Trigger }) {
  useEscapeDismissal(onClose, trigger);
  return null;
}

const mountMenu = () => {
  const root = createStandInRoot();
  roots.push(root);
  const listeners = new Set<Listener>();
  Reflect.set(globalThis, "document", {
    addEventListener: (_type: string, listener: Listener) => listeners.add(listener),
    removeEventListener: (_type: string, listener: Listener) => listeners.delete(listener),
  });
  const events: string[] = [];
  const trigger = { current: { focus: () => events.push("focus:trigger") } };
  root.render(createElement(Probe, { onClose: () => events.push("close"), trigger }));
  const press = (key: string) => {
    for (const listener of listeners) listener({ key, stopPropagation: () => {} });
  };
  return { events, press };
};

describe("dismissing a menu from the keyboard", () => {
  it("closes the menu on Escape and gives the focus back to its trigger", () => {
    const { events, press } = mountMenu();
    press("Escape");
    expect(events).toEqual(["close", "focus:trigger"]);
  });

  it("leaves the menu and the focus alone on another key", () => {
    const { events, press } = mountMenu();
    press("Enter");
    expect(events).toEqual([]);
  });
});
