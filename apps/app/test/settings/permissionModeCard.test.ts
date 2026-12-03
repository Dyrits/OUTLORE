import { createElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { permissionModeLabels, permissionModeOptions, sandboxNoteOf } from "../../src/editors/permissionModes";
import { PermissionModeCard } from "../../src/settings/permissionModeCard";

// The card is drawn with react-native; react-native-web renders the same tree to static markup.
vi.mock("react-native", async () => await import("react-native-web"));
vi.mock("react-native-svg", () => ({
  default: () => null,
  Path: () => null,
  Rect: () => null,
}));

const noop = () => {};

const cardMarkup = (props: Partial<Parameters<typeof PermissionModeCard>[0]> = {}) =>
  renderToStaticMarkup(
    createElement(PermissionModeCard, { mode: "Auto", onChange: noop, onOpenStanding: noop, ...props }),
  );

/** Every element of a rendered tree whose props satisfy a test, found through the children props alone. */
const findAll = (node: ReactNode, matches: (props: Record<string, unknown>) => boolean): ReactElement[] => {
  if (!isValidElement(node)) return Array.isArray(node) ? node.flatMap((child) => findAll(child, matches)) : [];
  const props = node.props as Record<string, unknown>;
  return [...(matches(props) ? [node] : []), ...findAll(props.children as ReactNode, matches)];
};

/** The props of the first element a tree holds with the props a test matches. */
const propsOf = <T>(tree: ReactNode, matches: (props: Record<string, unknown>) => boolean): T => {
  const [found] = findAll(tree, matches);
  if (found === undefined) throw new Error("No element of the card matches.");
  return found.props as T;
};

const renderCardTree = (props: Parameters<typeof PermissionModeCard>[0]): ReactNode => {
  let tree: ReactNode = null;
  renderToStaticMarkup(
    createElement(() => {
      tree = PermissionModeCard(props);
      return null;
    }),
  );
  return tree;
};

describe("the Permissions card of the Companions section", () => {
  it("offers the four permission modes, in the order of the composer's pickers", () => {
    const tree = renderCardTree({ mode: "Auto", onChange: noop, onOpenStanding: noop });
    const { label, options, value } = propsOf<{
      label: (mode: string) => string;
      options: string[];
      value: string;
    }>(tree, (props) => props.options === permissionModeOptions);
    expect(options.map(label)).toEqual(["Supervised", "Auto-accept edits", "Auto", "Full access"]);
    expect(value).toBe("Auto");
  });

  it("names the chosen mode and says what it means", () => {
    const markup = cardMarkup({ mode: "Supervised" });
    expect(markup).toContain(permissionModeLabels.Supervised);
    expect(markup).toContain("Commands and edits the harness submits for approval each ask.");
    expect(markup).not.toContain("Sandbox-covered commands and edits inside the workspace run without asking");
  });

  it("states that the mode covers every thread, whichever companion runs it", () => {
    expect(cardMarkup()).toContain("Every thread without a mode of its own runs with this mode");
  });

  it("changes the default mode when another mode is chosen", () => {
    const chosen: string[] = [];
    const tree = renderCardTree({ mode: "Auto", onChange: (mode) => chosen.push(mode), onOpenStanding: noop });
    propsOf<{ onChange: (mode: string) => void }>(tree, (props) => props.options === permissionModeOptions).onChange(
      "AutoAcceptEdits",
    );
    expect(chosen).toEqual(["AutoAcceptEdits"]);
  });

  it("opens the standing permissions and the answer history from a row of its own", () => {
    let opened = 0;
    const tree = renderCardTree({ mode: "Auto", onChange: noop, onOpenStanding: () => opened++ });
    propsOf<{ onPress: () => void }>(
      tree,
      (props) => props.accessibilityLabel === "Standing permissions and history",
    ).onPress();
    expect(opened).toBe(1);
    expect(cardMarkup()).toContain("Standing permissions and history");
  });

  it("shows what the sandbox lacks only at the modes that lean on it", () => {
    const problem = "The sandbox cannot start here.";
    expect(cardMarkup({ mode: "Auto", sandboxProblem: problem })).toContain(problem);
    expect(cardMarkup({ mode: "FullAccess", sandboxProblem: problem })).toContain(problem);
    expect(cardMarkup({ mode: "Supervised", sandboxProblem: problem })).not.toContain(problem);
    expect(cardMarkup({ mode: "Auto", sandboxProblem: null })).not.toContain("sandbox cannot");
  });
});

describe("wording what the sandbox lacks", () => {
  it("says commands run without it at Auto and Full access, each with what still asks", () => {
    // With no sandbox on the computer, a command asks at Auto (action-approval specification, Permission modes).
    expect(sandboxNoteOf("Auto", "No sandbox.")).toBe("No sandbox. Commands run without it, and each one asks.");
    expect(sandboxNoteOf("FullAccess", "No sandbox.")).toBe("No sandbox. Commands run without it and without asking.");
  });

  it("says nothing at the modes that never lean on the sandbox, or when nothing is lacking", () => {
    expect(sandboxNoteOf("Supervised", "No sandbox.")).toBeNull();
    expect(sandboxNoteOf("AutoAcceptEdits", "No sandbox.")).toBeNull();
    expect(sandboxNoteOf("Auto", null)).toBeNull();
  });
});
