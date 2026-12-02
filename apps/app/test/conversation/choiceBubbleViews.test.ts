import { type Choice, MissionId, type Question, QuestionId, ThreadId } from "@outlore/contracts";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { StyleSheet, Text } from "react-native";
import { describe, expect, it } from "vitest";
import { ChoiceBubbles } from "../../src/conversation/choiceBubbleViews";
import { deriveTokens } from "../../src/foundation/deriveTokens";
import { ThemeProvider } from "../../src/foundation/themeContext";

const sampleChoice: Choice = {
  allowsOther: true,
  header: "Target",
  multiple: true,
  options: [
    { description: "Use alpha", label: "Alpha" },
    { description: "Use beta", label: "Beta" },
  ],
  question: "Which target?",
};

const settledQuestion: Question = {
  answers: [["Beta", "Custom answer"]],
  askedAt: 1000,
  choices: [sampleChoice],
  details: "details",
  device: "Mac Mini",
  id: QuestionId.make("question-1"),
  message: null,
  missionId: MissionId.make("mission-1"),
  missionTitle: "Mission",
  outcome: "Answered",
  pattern: null,
  permission: null,
  resolvedAt: 2000,
  source: "Harness",
  summary: "summary",
  threadId: ThreadId.make("thread-1"),
  threadTitle: "Top",
};

const colorClassOf = (markup: string, label: string): string | null => {
  const index = markup.indexOf(`>${label}<`);
  if (index < 0) return null;
  const openTag = markup.slice(markup.lastIndexOf("<", index), index);
  return openTag.match(/r-color-[a-z0-9]+/)?.[0] ?? null;
};

describe("rendering settled choice answers", () => {
  it("paints chosen options and own-words answers with onAccent while unchosen options keep body text color", () => {
    const theme = { _tag: "Classic", name: "BlackAndWhite" } as const;
    const accessibility = { increasedContrast: true, reduceTransparency: false } as const;
    const derived = deriveTokens(theme, "Dark", "dark", accessibility);
    const markup = renderToStaticMarkup(
      createElement(
        ThemeProvider,
        { accessibility, look: "Dark", realmTheme: theme },
        createElement(ChoiceBubbles, { harness: "claude", question: settledQuestion }),
      ),
    );
    const probeStyles = StyleSheet.create({
      body: { color: derived.colors.text },
      onAccent: { color: derived.colors.onAccent },
    });
    const reference = renderToStaticMarkup(
      createElement(
        ThemeProvider,
        { accessibility, look: "Dark", realmTheme: theme },
        createElement(Text, { style: probeStyles.onAccent }, "ON_ACCENT"),
        createElement(Text, { style: probeStyles.body }, "BODY_TEXT"),
      ),
    );
    const onAccentClass = colorClassOf(reference, "ON_ACCENT");
    const bodyTextClass = colorClassOf(reference, "BODY_TEXT");
    expect(onAccentClass).not.toBeNull();
    expect(bodyTextClass).not.toBeNull();
    expect(onAccentClass).not.toBe(bodyTextClass);
    expect(colorClassOf(markup, "Alpha")).toBe(bodyTextClass);
    expect(colorClassOf(markup, "Beta")).toBe(onAccentClass);
    expect(colorClassOf(markup, "Custom answer")).toBe(onAccentClass);
  });
});
