import { createElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { type HostCardItem, HostsCard } from "../../src/settings/hostsCard";

// The card is drawn with react-native; react-native-web renders the same tree to static markup in Node.
vi.mock("react-native", async () => await import("react-native-web"));
vi.mock("react-native-svg", () => ({
  default: () => null,
  Path: () => null,
  Rect: () => null,
}));

const noop = () => {};

const sampleHosts: readonly HostCardItem[] = [
  { address: "localhost:4242", id: "local", isLocal: true, isReachable: true, name: "This Mac" },
  { address: "studio.local", id: "host-studio", isReachable: true, name: "Studio Mac" },
  { address: "mini.local", id: "host-mini", isReachable: false, name: "Office Mini" },
];

const findAll = (node: ReactNode, matches: (props: Record<string, unknown>) => boolean): ReactElement[] => {
  if (!isValidElement(node)) return Array.isArray(node) ? node.flatMap((child) => findAll(child, matches)) : [];
  const props = node.props as Record<string, unknown>;
  return [...(matches(props) ? [node] : []), ...findAll(props.children as ReactNode, matches)];
};

const propsOf = <T>(tree: ReactNode, matches: (props: Record<string, unknown>) => boolean): T => {
  const [found] = findAll(tree, matches);
  if (found === undefined) throw new Error("No element of the card matches.");
  return found.props as T;
};

const renderCardTree = (props: Parameters<typeof HostsCard>[0]): ReactNode => {
  let tree: ReactNode = null;
  renderToStaticMarkup(
    createElement(() => {
      tree = HostsCard(props);
      return null;
    }),
  );
  return tree;
};

describe("the Hosts card of the Workshop", () => {
  it("lists every known host with its address and reachability", () => {
    const markup = renderToStaticMarkup(
      createElement(HostsCard, {
        activeHostId: "host-studio",
        hosts: sampleHosts,
        onAddHost: noop,
        onChooseHost: noop,
      }),
    );

    expect(markup).toContain("Hosts");
    expect(markup).toContain("3 hosts");
    expect(markup).toContain("This Mac");
    expect(markup).toContain("localhost:4242 · This computer");
    expect(markup).toContain("Studio Mac");
    expect(markup).toContain("studio.local · Reachable");
    expect(markup).toContain("Office Mini");
    expect(markup).toContain("mini.local · Unreachable");
  });

  it("marks the active host and switches hosts when another row is pressed", () => {
    const chosen: string[] = [];
    const tree = renderCardTree({
      activeHostId: "host-studio",
      hosts: sampleHosts,
      onAddHost: noop,
      onChooseHost: (hostId) => chosen.push(hostId),
    });

    const markup = renderToStaticMarkup(
      createElement(HostsCard, {
        activeHostId: "host-studio",
        hosts: sampleHosts,
        onAddHost: noop,
        onChooseHost: noop,
      }),
    );
    expect(markup).toContain("Active");
    expect(markup).toContain("✓");

    const activeRow = propsOf<{ accessibilityState?: { selected?: boolean } }>(
      tree,
      (props) =>
        props.accessibilityRole === "button" &&
        typeof props.accessibilityLabel === "string" &&
        props.accessibilityLabel.includes("Studio Mac"),
    );
    const officeRow = propsOf<{ accessibilityState?: { selected?: boolean }; onPress: () => void }>(
      tree,
      (props) =>
        props.accessibilityRole === "button" &&
        typeof props.accessibilityLabel === "string" &&
        props.accessibilityLabel.includes("Office Mini"),
    );

    expect(activeRow.accessibilityState?.selected).toBe(true);
    expect(officeRow.accessibilityState?.selected).toBe(false);

    officeRow.onPress();
    expect(chosen).toEqual(["host-mini"]);
  });

  it("provides an Add a host button that triggers pairing", () => {
    let addCount = 0;
    const tree = renderCardTree({
      activeHostId: "local",
      hosts: sampleHosts,
      onAddHost: () => {
        addCount += 1;
      },
      onChooseHost: noop,
    });

    const markup = renderToStaticMarkup(
      createElement(HostsCard, {
        activeHostId: "local",
        hosts: sampleHosts,
        onAddHost: noop,
        onChooseHost: noop,
      }),
    );
    expect(markup).toContain("Add a host");

    const addButton = propsOf<{ onPress: () => void }>(tree, (props) => props.label === "Add a host");
    addButton.onPress();
    expect(addCount).toBe(1);
  });
});
