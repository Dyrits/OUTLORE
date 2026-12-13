import { ClientFrameJson, type Settings } from "@outlore/contracts";
import type { OpenTransport, TransportHandlers } from "@outlore/controller";
import { Schema } from "effect";
import { act, createElement, useEffect } from "react";
import { Platform } from "react-native";
import { afterEach, describe, expect, it } from "vitest";
import { ServiceClient } from "../../src/foundation/client";
import { ActiveHostContext } from "../../src/foundation/hostContext";
import { useTerminal } from "../../src/terminal/useTerminal";
import { waitUntilSettled } from "../fixtures/async";
import { createStandInRoot } from "../fixtures/standInRoot";

const cleanups: Array<() => void> = [];

afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
});

const fakeSettingsOf = (shouldAllowRemoteTerminals: boolean): Settings => ({
  autoArchiveDays: 10,
  backgroundCheckIns: null,
  backups: [],
  briefingLimit: 500,
  chatterThreshold: 20,
  companionPresets: { custom: [], tierNames: {} },
  defaultEffort: "high",
  defaultHarness: "codex",
  defaultMissionBudget: { cost: null, tokens: null },
  defaultModel: "sonnet",
  defaultPermissionMode: "Supervised",
  endedQuestMatchDays: 14,
  globalBudget: { cost: null, tokens: null },
  globalBudgetPeriod: "Month",
  intelHalfLives: { decision: 30, fact: 60, preference: 120, temporary: 5 },
  intelWarningPercent: 25,
  shouldAllowRemoteTerminals,
  shouldAutoArchive: false,
  shouldFetchPrices: true,
  shouldOpenOffTopicMissions: false,
  shouldShowAgentThreads: true,
  shouldShowFinishedQuests: false,
  shouldStreamReplies: true,
  shouldUseCodeMode: false,
  tiers: { Balanced: null, Heavy: null, Light: null },
});

const connectFakeSettingsClient = async (shouldAllowRemoteTerminals: boolean) => {
  let handlers: TransportHandlers | null = null;
  const open: OpenTransport = (nextHandlers) => {
    handlers = nextHandlers;
    queueMicrotask(nextHandlers.onOpen);
    return {
      close: () => {},
      isOpen: true,
      send: (raw) => {
        const frame = Schema.decodeUnknownSync(ClientFrameJson)(raw);
        const value = frame.request._tag === "ReadSettings" ? fakeSettingsOf(shouldAllowRemoteTerminals) : null;
        queueMicrotask(() => handlers?.onText(JSON.stringify({ _tag: "Success", id: frame.id, value })));
      },
    };
  };
  const client = await ServiceClient.connectThrough(open, "studio");
  cleanups.push(() => client.close());
  return client;
};

function TerminalProbe({
  client,
  onResult,
}: {
  readonly client: ServiceClient;
  readonly onResult: (result: ReturnType<typeof useTerminal>) => void;
}) {
  const result = useTerminal(client, "quest-1", "/work");
  useEffect(() => {
    onResult(result);
  });
  return null;
}

const renderUseTerminal = async (options: {
  readonly hasOutloreBridge: boolean;
  readonly hostId: string | null;
  readonly os: string;
  readonly shouldAllowRemoteTerminals: boolean;
}) => {
  const root = createStandInRoot();
  const originalOs = Object.getOwnPropertyDescriptor(Platform, "OS");
  const originalOutlore = Object.getOwnPropertyDescriptor(globalThis.window, "outlore");
  Object.defineProperty(Platform, "OS", { configurable: true, value: options.os, writable: true });
  if (options.hasOutloreBridge) Reflect.set(globalThis.window, "outlore", {});
  else Reflect.deleteProperty(globalThis.window, "outlore");
  try {
    const client = await connectFakeSettingsClient(options.shouldAllowRemoteTerminals);
    const seen: Array<ReturnType<typeof useTerminal>> = [];
    await act(async () => {
      root.render(
        createElement(
          ActiveHostContext.Provider,
          { value: { hostId: options.hostId, name: "Studio" } },
          createElement(TerminalProbe, { client, onResult: (result) => seen.push(result) }),
        ),
      );
      await waitUntilSettled();
    });
    await act(waitUntilSettled);
    const terminal = seen.at(-1);
    if (terminal === undefined) throw new Error("Expected useTerminal to render");
    return terminal;
  } finally {
    root.unmount();
    if (originalOs !== undefined) Object.defineProperty(Platform, "OS", originalOs);
    if (originalOutlore !== undefined) Object.defineProperty(globalThis.window, "outlore", originalOutlore);
    else Reflect.deleteProperty(globalThis.window, "outlore");
  }
};

describe("offering the conversation terminal on each screen", () => {
  it("offers no terminal on the phone even when window is defined and remote terminals are allowed", async () => {
    const terminal = await renderUseTerminal({
      hasOutloreBridge: false,
      hostId: "studio",
      os: "android",
      shouldAllowRemoteTerminals: true,
    });
    expect(terminal.onBang).toBeNull();
    expect(terminal.run).toBeNull();
  });

  it("offers the terminal on a paired browser when remote terminals are allowed", async () => {
    const terminal = await renderUseTerminal({
      hasOutloreBridge: false,
      hostId: "studio",
      os: "web",
      shouldAllowRemoteTerminals: true,
    });
    expect(terminal.onBang).not.toBeNull();
    expect(terminal.run).not.toBeNull();
  });

  it("offers the terminal on the desktop window for its own host", async () => {
    const terminal = await renderUseTerminal({
      hasOutloreBridge: true,
      hostId: null,
      os: "web",
      shouldAllowRemoteTerminals: false,
    });
    expect(terminal.onBang).not.toBeNull();
    expect(terminal.run).not.toBeNull();
  });
});
