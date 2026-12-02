import { createElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { hostEntriesOf } from "../../src/settings/hostEntries";
import { type HostCardItem, HostsCard } from "../../src/settings/hostsCard";

const noop = () => {};

const sampleHosts: readonly HostCardItem[] = [
  { id: "local", isLocal: true, isReachable: true, name: "This Mac" },
  { id: "host-studio", isReachable: true, name: "Studio Mac" },
  { id: "host-laptop", name: "Travel Laptop" },
  { id: "host-mini", isReachable: false, name: "Office Mini" },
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

describe("building host entries for the Hosts card", () => {
  it("reports reachability only for the local computer or the currently active paired host", () => {
    const entries = hostEntriesOf({
      activeId: "host-studio",
      computerName: "This Mac",
      hasLocalComputer: true,
      hosts: [
        { id: "host-studio", name: "Studio Mac" },
        { id: "host-mini", name: "Office Mini" },
      ],
      isActiveReachable: false,
    });
    expect(entries).toEqual([
      { id: "local", isLocal: true, isReachable: true, name: "This Mac" },
      { id: "host-studio", isReachable: false, name: "Studio Mac" },
      { id: "host-mini", name: "Office Mini" },
    ]);
  });
});

describe("the Hosts card of the Workshop", () => {
  it("lists every known host with its current state and no false reachability", () => {
    const markup = renderToStaticMarkup(
      createElement(HostsCard, {
        activeHostId: "host-studio",
        hosts: sampleHosts,
        onAddHost: noop,
        onChooseHost: noop,
      }),
    );

    expect(markup).toContain("Hosts");
    expect(markup).toContain("4 hosts");
    expect(markup).toContain("This Mac");
    expect(markup).toContain("This computer");
    expect(markup).toContain("Studio Mac");
    expect(markup).toContain("Reachable");
    expect(markup).toContain("Travel Laptop");
    expect(markup).toContain("Paired host");
    expect(markup).toContain("Office Mini");
    expect(markup).toContain("Unreachable");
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

  it("offers Remove only for paired hosts and waits for confirmation before calling onRemoveHost", () => {
    const removed: string[] = [];
    const tree = renderCardTree({
      activeHostId: "local",
      hosts: sampleHosts,
      onAddHost: noop,
      onChooseHost: noop,
      onRemoveHost: (hostId) => {
        removed.push(hostId);
      },
    });

    const removeButtons = findAll(
      tree,
      (props) =>
        props.accessibilityRole === "button" &&
        typeof props.accessibilityLabel === "string" &&
        props.accessibilityLabel.startsWith("Remove "),
    );
    expect(removeButtons.map((button) => (button.props as { accessibilityLabel: string }).accessibilityLabel)).toEqual([
      "Remove Studio Mac",
      "Remove Travel Laptop",
      "Remove Office Mini",
    ]);

    // Pressing Remove opens confirmation instead of removing immediately.
    const studioRemove = removeButtons[0]?.props as { onPress: () => void };
    studioRemove.onPress();
    expect(removed).toEqual([]);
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
