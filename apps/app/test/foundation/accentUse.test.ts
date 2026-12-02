import { MissionId } from "@outlore/contracts";
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SendToParentControl } from "../../src/conversation/sendToParentControl";
import { PresetChooser } from "../../src/editors/presetChooser";
import { deriveTokens } from "../../src/foundation/deriveTokens";
import { ThemeProvider } from "../../src/foundation/themeContext";
import { QuestChecklist } from "../../src/outposts/outpostArchiveChoices";
import { Button } from "../../src/ui/button";
import {
  borderClassFor,
  borderClassOf,
  colorClassFor,
  colorClassOf,
  outlineClassAround,
} from "../fixtures/renderedColor";

// Realm workspaces, acceptance 12: the readability pass holds the accent only to its own label, so under Increased
// Contrast a mark on it takes onAccent, and an outline against another surface takes a token checked there.
const theme = { _tag: "Classic", name: "Iskios" } as const;
const accessibility = { increasedContrast: true, reduceTransparency: false } as const;
const { colors } = deriveTokens(theme, "Dark", "dark", accessibility);

const markupOf = (child: ReactElement) =>
  renderToStaticMarkup(createElement(ThemeProvider, { accessibility, look: "Dark", realmTheme: theme }, child));

describe("marking a checked box filled with the accent", () => {
  it("draws the outpost archive's check mark in onAccent", () => {
    const quest = { id: MissionId.make("mission-1"), isWorking: false, title: "Quest" };
    const markup = markupOf(
      createElement(QuestChecklist, { isBusy: false, moved: new Set([quest.id]), onToggle: () => {}, quests: [quest] }),
    );
    expect(colorClassOf(markup, "✓")).toBe(colorClassFor(colors.onAccent));
  });

  it("draws the send-to-parent check mark in onAccent", () => {
    const markup = markupOf(
      createElement(SendToParentControl, {
        isChecked: true,
        onToggleChecked: () => {},
        onToggleFullContext: () => {},
        parentKind: "quest",
        parentLabel: "Parent",
        shouldIncludeFullContext: false,
      }),
    );
    expect(colorClassOf(markup, "✓")).toBe(colorClassFor(colors.onAccent));
  });
});

describe("outlining controls around the accent", () => {
  it("outlines the selected companion card in accentText, which is read on its fill and around it", () => {
    const preset = {
      backups: [],
      name: "Steady",
      runner: { accountId: null, effort: "default", harness: "claude", model: "claude-opus-5-5" },
    } as const;
    const markup = markupOf(
      createElement(PresetChooser, {
        entries: [{ isChosen: true, preset }],
        harnesses: null,
        isChainListed: false,
        onPreset: () => {},
      }),
    );
    expect(borderClassOf(markup, "Preset Steady")).toBe(borderClassFor(colors.accentText));
  });

  it("outlines the primary button in edge, which is seen against the page", () => {
    const markup = markupOf(createElement(Button, { label: "Save", onPress: () => {} }));
    expect(outlineClassAround(markup, "Save")).toBe(borderClassFor(colors.edge));
  });
});
