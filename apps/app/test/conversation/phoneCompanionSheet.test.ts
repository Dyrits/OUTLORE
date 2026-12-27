import { type MissionDetail, ThreadId } from "@outlore/contracts";
import { act, createElement } from "react";
import { describe, expect, it } from "vitest";
import { PhoneCompanionChoices } from "../../src/conversation/phoneCompanionSheet";
import { ThemeProvider } from "../../src/foundation/theme";
import { connectHeldHost } from "../fixtures/heldHost";
import { buttonOf, mount, shows } from "../fixtures/mountedScreen";
import { press } from "../fixtures/standInPage";

// The phone's Companion sheet: model, effort and permissions, each applied at once (CHG-1077).

const emptyConsumption = {
  earlierTurns: 0,
  estimated: 0,
  reported: 0,
  tokens: { cacheCreation: 0, cacheRead: 0, input: 0, output: 0 },
  turns: 0,
  unpricedTurns: 0,
};

const reads = {
  ListHarnesses: {
    harnesses: [
      {
        accounts: [
          { detail: null, id: null, label: "Studio", signIn: "SignedIn" },
          { detail: null, id: "work", label: "Work", signIn: "SignedIn" },
        ],
        models: [
          { efforts: ["low", "high"], id: "claude-opus-5-5", label: "Opus 5.5" },
          { efforts: ["low"], id: "claude-sonnet-5-5", label: "Sonnet 5.5" },
          { efforts: [], id: "claude-haiku-4-5", label: "Haiku 4.5" },
        ],
        name: "claude",
        problem: null,
        update: null,
        version: "1.0.0",
      },
    ],
  },
  ReadSettings: {
    autoArchiveDays: 10,
    backgroundCheckIns: null,
    backups: [],
    briefingLimit: 500,
    chatterThreshold: 20,
    companionPresets: { custom: [], tierNames: {} },
    defaultEffort: "high",
    defaultHarness: "claude",
    defaultMissionBudget: { cost: null, tokens: null },
    defaultModel: "claude-opus-5-5",
    defaultPermissionMode: "Auto",
    endedQuestMatchDays: 14,
    globalBudget: { cost: null, tokens: null },
    globalBudgetPeriod: "Month",
    intelHalfLives: { decision: 30, fact: 60, preference: 120, temporary: 5 },
    intelWarningPercent: 25,
    shouldAllowRemoteTerminals: false,
    shouldAutoArchive: false,
    shouldFetchPrices: true,
    shouldOpenOffTopicMissions: false,
    shouldShowAgentThreads: true,
    shouldShowFinishedQuests: false,
    shouldStreamReplies: true,
    shouldUseCodeMode: false,
    tiers: { Balanced: null, Heavy: null, Light: null },
  },
  ReadThreadPanel: {
    backups: [{ accountId: null, effort: "default", harness: "codex", model: "gpt-5" }],
    budget: { limits: { cost: null, tokens: null }, spent: { cost: 0, tokens: 0 } },
    connectorTools: [],
    consumption: emptyConsumption,
    context: null,
    outloreTools: [],
    planLimits: null,
    spending: { cost: 0, tokens: 0 },
    turnCount: 0,
  },
};

const sheetOf = async (thread: object = {}, answers: Record<string, unknown> = reads) => {
  const host = await connectHeldHost({ reads: answers });
  const shown = {
    accountId: null,
    effort: "high",
    harness: "claude",
    id: ThreadId.make("top-quest"),
    model: "claude-opus-5-5",
    ...thread,
  } as unknown as MissionDetail["thread"];
  const page = await mount(createElement(PhoneCompanionChoices, { client: host.client, thread: shown }));
  const checked = () =>
    page
      .select((element) => element.getAttribute("aria-checked") === "true")
      .map((element) => element.getAttribute("aria-label") ?? element.textContent);
  // What the thread runs on as the host next reports it.
  const report = async (next: object) => {
    const sheet = createElement(PhoneCompanionChoices, { client: host.client, thread: { ...shown, ...next } });
    await act(async () => page.render(createElement(ThemeProvider, null, sheet)));
  };
  return { checked, host, page, report };
};

const sentOf = (host: Awaited<ReturnType<typeof connectHeldHost>>) =>
  host.requests().filter(({ _tag }) => _tag !== "ListModelEfforts");

describe("the phone's Companion sheet", () => {
  it("marks what the thread runs on and sends nothing when any of it is pressed again", async () => {
    const { checked, host, page } = await sheetOf();
    expect(checked()).toEqual(["Opus 5.5, Claude Code, Studio", "High", "Auto"]);
    press(buttonOf(page, "Opus 5.5, Claude Code, Studio"));
    press(buttonOf(page, "High"));
    press(buttonOf(page, "Auto"));
    expect(sentOf(host)).toEqual([]);
    expect(shows(page, "This is the default set in the Workshop.")).toBe(true);
    expect(page.select((element) => element.textContent.startsWith("Use the default"))).toEqual([]);
  });

  it("changes the model, keeping only an effort it offers, or hands over to a backup on another harness", async () => {
    const { host, page } = await sheetOf();
    press(buttonOf(page, "Sonnet 5.5, Claude Code, Studio"));
    press(buttonOf(page, "GPT-5, Codex"));
    expect(sentOf(host)).toMatchObject([
      { _tag: "ChangeThreadRunner", effort: "default", harness: "claude", model: "claude-sonnet-5-5" },
      { _tag: "ChangeThreadRunner", effort: "default", harness: "codex", model: "gpt-5" },
    ]);
  });

  it("changes the effort and the permissions, and goes back to the default", async () => {
    const { host, page } = await sheetOf({ permissionMode: "Supervised" });
    press(buttonOf(page, "Low"));
    press(buttonOf(page, "Full"));
    press(buttonOf(page, "Use the default (Auto)"));
    expect(sentOf(host)).toMatchObject([
      { _tag: "ChangeThreadRunner", effort: "low", model: "claude-opus-5-5" },
      { _tag: "SetThreadPermissionMode", mode: "FullAccess" },
      { _tag: "SetThreadPermissionMode", mode: null },
    ]);
  });

  it("says why a change was refused, and goes back to what the thread runs on", async () => {
    const { checked, host, page } = await sheetOf();
    press(buttonOf(page, "Low"));
    expect(checked()).toContain("Low");
    await host.refuseAll();
    expect(shows(page, "Not now.")).toBe(true);
    expect(checked()).toEqual(["Opus 5.5, Claude Code, Studio", "High", "Auto"]);
  });

  it("builds an effort on the model just chosen, before the thread says so", async () => {
    const { host, page } = await sheetOf({ effort: "low" });
    press(buttonOf(page, "Haiku 4.5, Claude Code, Studio"));
    press(buttonOf(page, "Opus 5.5, Claude Code, Studio"));
    press(buttonOf(page, "High"));
    expect(sentOf(host)).toMatchObject([
      { model: "claude-haiku-4-5" },
      { model: "claude-opus-5-5" },
      { effort: "high", model: "claude-opus-5-5" },
    ]);
  });

  it("shows what was asked until the thread has it all, then whatever the thread says", async () => {
    const { checked, host, page, report } = await sheetOf({ effort: "low" });
    const confirm = (model: string) =>
      host.confirmWhere((request) => request._tag === "ChangeThreadRunner" && request.model === model);
    press(buttonOf(page, "Haiku 4.5, Claude Code, Studio"));
    press(buttonOf(page, "Sonnet 5.5, Claude Code, Studio"));
    await confirm("claude-haiku-4-5");
    await report({ model: "claude-haiku-4-5" });
    expect(checked()).toContain("Sonnet 5.5, Claude Code, Studio");
    await confirm("claude-sonnet-5-5");
    await report({ model: "claude-sonnet-5-5" });
    await report({ model: "claude-opus-5-5" });
    expect(checked()).toContain("Opus 5.5, Claude Code, Studio");
  });

  it("keeps the model's refusal when the permissions are changed after it", async () => {
    const { host, page } = await sheetOf();
    press(buttonOf(page, "Sonnet 5.5, Claude Code, Studio"));
    press(buttonOf(page, "Full"));
    await host.confirmWhere((request) => request._tag === "SetThreadPermissionMode");
    await host.refuseAll();
    expect(shows(page, "Not now.")).toBe(true);
  });

  it("names the plan limits only when the account reports them", async () => {
    const without = await sheetOf();
    const named = (page: typeof without.page) =>
      page.select((element) => element.textContent.startsWith("Plan limits: "));
    expect(named(without.page)).toEqual([]);
    const planLimits = { readAt: 1_000, windows: [{ label: "Weekly", resetsAt: 0, usedPercent: 93 }] };
    const { page } = await sheetOf({}, { ...reads, ReadThreadPanel: { ...reads.ReadThreadPanel, planLimits } });
    expect(named(page)[0]?.textContent).toContain("Weekly 93%");
  });

  it("hands the thread to a backup as the backup is, on its account and at its effort", async () => {
    const backups = [{ accountId: "work", effort: "low", harness: "claude", model: "claude-sonnet-5-5" }];
    const answers = { ...reads, ReadThreadPanel: { ...reads.ReadThreadPanel, backups } };
    const { host, page } = await sheetOf({}, answers);
    press(buttonOf(page, "Sonnet 5.5, Claude Code, low effort, Work"));
    expect(sentOf(host)).toMatchObject([
      { _tag: "ChangeThreadRunner", accountId: "work", effort: "low", model: "claude-sonnet-5-5" },
    ]);
  });

  it("keeps the thread's account when the model changes", async () => {
    const { host, page } = await sheetOf({ accountId: "work", effort: "low" });
    press(buttonOf(page, "Sonnet 5.5, Claude Code, Work"));
    expect(sentOf(host)).toMatchObject([{ accountId: "work", effort: "low", model: "claude-sonnet-5-5" }]);
  });

  it("offers no effort for a model without levels", async () => {
    const { page } = await sheetOf({ effort: "default", model: "claude-haiku-4-5" });
    expect(page.select((element) => element.getAttribute("aria-label") === "Effort")).toEqual([]);
    expect(page.select((element) => element.getAttribute("aria-label") === "Permissions")).toHaveLength(1);
  });
});
