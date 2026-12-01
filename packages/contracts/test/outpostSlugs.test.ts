import { describe, expect, it } from "vitest";
import { mentionReferencesOf, mentionTokenOf, outpostSlugOf, referenceTokensOf } from "../src/index.ts";

describe("an outpost's name written like a Slack channel", () => {
  it("lowercases, joins words with single hyphens, and drops accents and edge hyphens", () => {
    expect(outpostSlugOf("My Project")).toBe("my-project");
    expect(outpostSlugOf("  OUTLORE  ")).toBe("outlore");
    expect(outpostSlugOf("Café_du  Monde!!")).toBe("cafe-du-monde");
    expect(outpostSlugOf("--already-kebab--")).toBe("already-kebab");
  });

  it("is empty when nothing is a letter or a digit, and stays within 80 characters", () => {
    expect(outpostSlugOf("  --- !! ")).toBe("");
    expect(outpostSlugOf(`${"a".repeat(79)} b`)).toBe("a".repeat(79));
    expect(outpostSlugOf("x".repeat(120))).toHaveLength(80);
  });

  it("changes nothing when applied twice", () => {
    for (const name of ["My Project", "Café_du  Monde!!", "a-b--c", "X".repeat(90)])
      expect(outpostSlugOf(outpostSlugOf(name))).toBe(outpostSlugOf(name));
  });
});

describe("naming an outpost, quest, or errand with # in a message", () => {
  it("writes each kind with a #", () => {
    expect(mentionTokenOf({ id: "r1", kind: "outpost" })).toBe("#outpost:r1");
    expect(mentionTokenOf({ id: "q1", kind: "quest" })).toBe("#quest:q1");
    expect(mentionTokenOf({ id: "t1", kind: "side-quest" })).toBe("#side-quest:t1");
  });

  it("finds # words that start a word, with their position, and nothing else with a #", () => {
    const text = "Use #outpost:4d-e, not issue #12 or a#outpost:x or # outpost:y.";
    expect(referenceTokensOf(text)).toEqual([{ end: 17, path: "outpost:4d-e", start: 4 }]);
  });

  it("reads the # references in order, each once, and not the @ words written before CHG-0777", () => {
    expect(
      mentionReferencesOf("#outpost:a then #quest:b, @quest:z, @outpost:a again, #outpost:c, #outpost:a."),
    ).toEqual([
      { id: "a", kind: "outpost" },
      { id: "b", kind: "quest" },
      { id: "c", kind: "outpost" },
    ]);
  });
});
