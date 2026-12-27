import { AccountId, type HarnessList } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import { permissionChangeOf, rowChoiceOf, sheetModelsOf } from "../../src/conversation/phoneCompanionRules";
import type { Runner } from "../../src/editors/runner";

const work = AccountId.make("work");
const current: Runner = { accountId: null, effort: "high", harness: "claude", model: "claude-opus-5-5" };
const codex: Runner = { accountId: null, effort: "default", harness: "codex", model: "gpt-5" };
const models = ["claude-opus-5-5", "claude-sonnet-5-5"];
const listOf = (rows: ReturnType<typeof sheetModelsOf>) =>
  rows.map(({ isCurrent, runner }) => [runner.harness, runner.model, runner.effort, isCurrent]);

describe("the models of the phone's Companion sheet", () => {
  it("lists the account's models at the thread's effort, the current one marked, then the backups elsewhere", () => {
    const sonnet = { ...current, model: "claude-sonnet-5-5" };
    expect(listOf(sheetModelsOf(null, current, models, [sonnet, codex, { ...codex, effort: "high" }]))).toEqual([
      ["claude", "claude-opus-5-5", "high", true],
      ["claude", "claude-sonnet-5-5", "high", false],
      ["codex", "gpt-5", "default", false],
    ]);
  });

  it("keeps a current model the account no longer lists, and a backup on another account", () => {
    const rows = sheetModelsOf(null, { ...current, model: "claude-haiku-4-5" }, models, [
      { ...current, accountId: work },
    ]);
    expect(rows.map(({ isCurrent, runner }) => [runner.accountId, runner.model, isCurrent])).toEqual([
      [null, "claude-opus-5-5", false],
      [null, "claude-sonnet-5-5", false],
      [null, "claude-haiku-4-5", true],
      [work, "claude-opus-5-5", false],
    ]);
  });

  const harnesses = {
    harnesses: [
      {
        accounts: [
          { detail: null, id: null, label: "Studio", signIn: "SignedIn" },
          { detail: null, id: work, label: "Work", signIn: "SignedOut" },
        ],
        models: [],
        name: "claude",
        problem: null,
      },
      { accounts: [], models: [], name: "codex", problem: "Codex is not installed." },
    ],
  } as never as HarnessList;

  it("names a row by its model and what runs it, a backup with its effort and why it cannot run", () => {
    const rows = sheetModelsOf(harnesses, current, [], [{ ...current, accountId: work }, codex]);
    expect(rows.map(({ detail, problem, title }) => [title, detail, problem])).toEqual([
      ["Opus 5.5", "Claude Code, Studio", null],
      ["Opus 5.5", "Claude Code, high effort, Work, signed out", "signed out"],
      ["GPT-5", "Codex, not installed", "not installed"],
    ]);
  });

  it("offers nothing but the current model on an account that was removed or signed out", () => {
    const gone = { ...current, accountId: AccountId.make("gone") };
    expect(sheetModelsOf(harnesses, gone, models, []).map(({ detail, runner }) => [runner.model, detail])).toEqual([
      ["claude-opus-5-5", "Claude Code, removed account"],
    ]);
    expect(sheetModelsOf(harnesses, { ...current, accountId: work }, models, [])).toHaveLength(1);
  });

  it("changes the model on the thread's account, hands over elsewhere, and ignores what cannot be chosen", () => {
    const rows = sheetModelsOf(null, current, models, [codex, { ...current, accountId: work }]);
    expect(rows.map((row) => rowChoiceOf(current, row))).toEqual(["none", "model", "runner", "runner"]);
    const unavailable = sheetModelsOf(harnesses, current, [], [codex])[1];
    expect(unavailable === undefined ? null : rowChoiceOf(current, unavailable)).toBe("none");
  });
});

describe("a permission pressed on the sheet", () => {
  it("is set only when it is not the one in force, so an inherited default stays inherited", () => {
    expect(permissionChangeOf(null, "Auto", "Auto")).toBeUndefined();
    expect(permissionChangeOf("Supervised", "Auto", "Supervised")).toBeUndefined();
    expect(permissionChangeOf(null, "Auto", "Supervised")).toBe("Supervised");
    expect(permissionChangeOf("Supervised", "Auto", "Auto")).toBe("Auto");
  });
});
