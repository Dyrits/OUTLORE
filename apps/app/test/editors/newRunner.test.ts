import { AccountId, type AccountStatus, type HarnessInfo, type HarnessList } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import { newRunnerOf } from "../../src/editors/presetChain";

const accountOf = (
  id: string,
  signIn: AccountStatus["signIn"],
  models: ReadonlyArray<{ readonly id: string; readonly label: string }>,
): AccountStatus => ({
  detail: null,
  id: AccountId.make(id),
  label: id,
  models,
  signIn,
});

const harnessOf = (name: HarnessInfo["name"], overrides: Partial<Omit<HarnessInfo, "name">> = {}): HarnessInfo => ({
  accounts: [],
  models: [],
  name,
  problem: null,
  update: null,
  version: "1.0.0",
  ...overrides,
});

describe("choosing a new Companion for an added chain or fallback row", () => {
  it("skips a signed-out account when a signed-in account is available", () => {
    const mixed: HarnessList = {
      harnesses: [
        harnessOf("claude", {
          accounts: [
            accountOf("account-signed-out", "SignedOut", []),
            accountOf("account-ready", "SignedIn", [{ id: "claude-sonnet-5-5", label: "Sonnet 5.5" }]),
          ],
          models: [{ id: "claude-sonnet-5-5", label: "Sonnet 5.5" }],
        }),
      ],
    };
    expect(newRunnerOf(mixed)).toEqual({
      accountId: AccountId.make("account-ready"),
      effort: "default",
      harness: "claude",
      model: "claude-sonnet-5-5",
    });
  });

  it("prefers a signed-in harness over one whose accounts are all signed out", () => {
    const signedOutFirst: HarnessList = {
      harnesses: [
        harnessOf("claude", {
          accounts: [accountOf("old", "SignedOut", [])],
          models: [{ id: "claude-sonnet-5-5", label: "Sonnet 5.5" }],
        }),
        harnessOf("codex", {
          accounts: [accountOf("ready", "SignedIn", [{ id: "gpt-6.1-sol", label: "Sol" }])],
          models: [{ id: "gpt-6.1-sol", label: "Sol" }],
        }),
      ],
    };
    expect(newRunnerOf(signedOutFirst)).toEqual({
      accountId: AccountId.make("ready"),
      effort: "default",
      harness: "codex",
      model: "gpt-6.1-sol",
    });
  });

  it("prefers another installed harness with models when asked for a fallback, never picking a broken harness", () => {
    const withBroken: HarnessList = {
      harnesses: [
        harnessOf("claude", { models: [{ id: "claude-sonnet-5-5", label: "Sonnet 5.5" }] }),
        harnessOf("codex", { models: [{ id: "gpt-6.1-sol", label: "Sol" }], problem: "Not installed" }),
        harnessOf("antigravity", { models: [{ id: "gemini-4", label: "Gemini 4" }] }),
      ],
    };
    expect(newRunnerOf(withBroken, false, "claude")).toEqual({
      accountId: null,
      effort: "default",
      harness: "antigravity",
      model: "gemini-4",
    });
  });

  it("falls back to the first usable harness rather than an uninstalled one when no other harness is available", () => {
    const onlyClaude: HarnessList = {
      harnesses: [
        harnessOf("claude", { models: [{ id: "claude-sonnet-5-5", label: "Sonnet 5.5" }] }),
        harnessOf("codex", { problem: "Not installed" }),
      ],
    };
    expect(newRunnerOf(onlyClaude, false, "claude")).toEqual({
      accountId: null,
      effort: "default",
      harness: "claude",
      model: "claude-sonnet-5-5",
    });
  });

  it("falls back to claude default when no harnesses have loaded or none are usable", () => {
    expect(newRunnerOf(null)).toEqual({ accountId: null, effort: "default", harness: "claude", model: "default" });
    expect(newRunnerOf({ harnesses: [harnessOf("codex", { problem: "Not installed" })] })).toEqual({
      accountId: null,
      effort: "default",
      harness: "claude",
      model: "default",
    });
  });
});
