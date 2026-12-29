import { describe, expect, it } from "vitest";
import type { PickerTab } from "../../src/editors/accountModels";
import {
  groupNameOf,
  isSearchOffered,
  isSoleModelOf,
  modelGroupsOf,
  noModelTextOf,
} from "../../src/editors/modelMenuRules";

const tabOf = (
  harness: PickerTab["harness"],
  names: ReadonlyArray<string>,
  problem: PickerTab["problem"] = null,
): PickerTab => ({
  accountId: null,
  harness,
  label: "Personal",
  models: names.map((name) => ({ id: name, label: name })),
  problem,
});

const namesOf = (groups: ReturnType<typeof modelGroupsOf>) =>
  groups.map((group) => [group.harness, group.models.map((model) => model.label), group.isAccountNamed]);

describe("what a composer's model menu lists", () => {
  it("takes a search only past nine models that can run", () => {
    const nine = Array.from({ length: 9 }, (_, index) => `model-${index}`);
    expect(isSearchOffered([tabOf("claude", nine)])).toBe(false);
    expect(isSearchOffered([tabOf("claude", nine), tabOf("codex", ["one-more"])])).toBe(true);
    expect(isSearchOffered([tabOf("claude", nine), tabOf("codex", ["one-more"], "signed out")])).toBe(false);
  });

  it("groups the models that match under their harness, leaving out what cannot run or has none", () => {
    const tabs = [
      tabOf("claude", ["opus", "sonnet"]),
      tabOf("codex", ["gpt"]),
      tabOf("opencode", ["opus-open"], "signed out"),
    ];
    expect(namesOf(modelGroupsOf(tabs, ""))).toEqual([
      ["claude", ["opus", "sonnet"], false],
      ["codex", ["gpt"], false],
    ]);
    expect(namesOf(modelGroupsOf(tabs, "opus"))).toEqual([["claude", ["opus"], false]]);
  });

  it("says which account a group runs on when its harness stands there twice", () => {
    const tabs = [tabOf("claude", ["opus"]), tabOf("claude", ["opus"])];
    expect(modelGroupsOf(tabs, "").map((group) => group.isAccountNamed)).toEqual([true, true]);
  });
});

describe("how a model menu says what stands", () => {
  const current = { accountId: null, harness: "claude", model: "opus" } as const;
  const group = { accountId: null, harness: "claude" } as const;

  it("ticks a model only while it runs alone", () => {
    expect(isSoleModelOf(current, [], group, "opus")).toBe(true);
    expect(isSoleModelOf(current, [{}], group, "opus")).toBe(false);
    expect(isSoleModelOf(current, null, group, "opus")).toBe(false);
    expect(isSoleModelOf(current, [], group, "sonnet")).toBe(false);
    expect(isSoleModelOf(current, [], { ...group, harness: "codex" }, "opus")).toBe(false);
  });

  it("names the account beside the harness only where it must, and why nothing is listed", () => {
    expect(groupNameOf({ harness: "codex", isAccountNamed: false, label: "Work" })).toBe("Codex");
    expect(groupNameOf({ harness: "codex", isAccountNamed: true, label: "Work" })).toBe("Codex · Work");
    expect(noModelTextOf(" ")).toBe("No model is available.");
    expect(noModelTextOf("opus")).toBe("No model matches.");
  });
});
