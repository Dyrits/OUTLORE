import { act, type ReactNode } from "react";
import { createRoot } from "react-dom/client";

const ignore = () => {};

// The least of a page that React's web renderer asks of the element it mounts into, for components that draw nothing.
const standInElementOf = (): Element => {
  const page = { activeElement: null, addEventListener: ignore, nodeType: 9, removeEventListener: ignore };
  return Object.assign(Object.create(null), {
    addEventListener: ignore,
    namespaceURI: "http://www.w3.org/1999/xhtml",
    nodeName: "DIV",
    nodeType: 1,
    ownerDocument: page,
    removeEventListener: ignore,
    tagName: "DIV",
    textContent: "",
  });
};

/** A mounted React root with effects running, for testing a hook through a component that renders nothing. */
export type StandInRoot = {
  readonly render: (node: ReactNode) => void;
  readonly unmount: () => void;
};

/** Creates a stand-in root in plain Node. */
export const createStandInRoot = (): StandInRoot => {
  // Left in place after unmounting: React's scheduler may still read them, and each test file has its own globals.
  Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);
  Reflect.set(globalThis, "window", { HTMLIFrameElement: class {} });
  const root = createRoot(standInElementOf());
  return {
    render: (node) => act(() => root.render(node)),
    unmount: () => act(() => root.unmount()),
  };
};
