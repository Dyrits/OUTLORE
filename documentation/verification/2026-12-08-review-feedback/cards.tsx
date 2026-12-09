import { createRoot } from "react-dom/client";
import { PageNavigation } from "app-source/foundation/pageNavigation";
import { useState } from "react";
import { ChroniclerConversation } from "app-source/conversation/guildmaster";
import { ServiceClient } from "app-source/foundation/client";
import { HostMenuContext } from "app-source/foundation/hostContext";
import { ThemeProvider } from "app-source/foundation/theme";

const sent: unknown[] = [];
const opened: string[] = [];
const zero = { cacheCreation: 0, cacheRead: 0, input: 0, output: 0 };
const mission = {
  budget: { limits: { cost: null, tokens: null }, spent: { cost: 0, tokens: 0 } },
  consumption: { earlierTurns: 0, estimated: 0, reported: 0, tokens: zero, turns: 1, unpricedTurns: 0 },
  harness: "claude", id: "gm-a", isEmpty: false, isTitleByUser: true, lastActivityAt: 1, lastExchange: { owner: null, reply: null },
  model: "default", prompt: null, realmId: "realm-1", ritual: null, runningCount: 0, state: "Resting", threadCount: 1,
  title: "Chronicler", topThreadId: "gm-thread", usage: zero, workspaceId: "outpost-a", workspaceName: "Outpost A",
};
const thread = {
  accountId: null, accountLabel: "", actions: { canOpenBeneath: false, canResume: false, canStop: false, isInTurn: false },
  blocker: null, depth: 0, effort: "default", failure: null, harness: "claude", id: "gm-thread", model: "default",
  ownCopy: null, parentId: null, state: "Resting", title: "Chronicler", turnHarness: null, turnModel: null, waitingCount: 0, workspace: null,
};
const detail = {
  activities: [], budgetEvents: [], budgetStop: null, chatter: [], handovers: [], loreChanges: [],
  loreGauge: { count: 0, isOverWarning: false, tokens: 0, warningPercent: 80, windowTokens: 200000 },
  messages: [], mission, questions: [], suggestions: [], thread, threads: [],
};
const header = { at: 10, errandTitle: null, missionId: "m-1", questTitle: "Ship release", threadId: "t-1" };
const stopOf = (id: string, scope: string) => ({
  account: null, accountLabel: null, id, missionId: scope === "Mission" ? "m-1" : null, missionTitle: null, reachedAt: 10, scope, threadId: "t-1",
});
const items = [
  { ...header, _tag: "BudgetStop", budgetStop: stopOf("s-1", "Mission") },
  { ...header, _tag: "ChatterHold", chatter: { count: 12, firstId: "t-1", firstTitle: "One", id: "c-1", secondId: "t-9", secondTitle: "Two" } },
  { ...header, _tag: "Suggestion", suggestion: {
    accountId: null, backups: [], effort: "default", forwardMessageId: null, harness: "claude", id: "sg-1", isAutomatic: false,
    isFromGuildmaster: false, matches: [{ missionId: "m-2", state: "Resting", title: "Existing quest" }], model: "default", outcome: null,
    outpostPath: null, targetMissionId: null, targetThreadId: null, targetTitle: null, text: "Another thing", title: "Another quest", askedAt: 10, isRitual: false, resolvedAt: null, threadId: "t-1",
  } },
];
const open = (handlers: { onOpen: () => void; onText: (raw: string) => void }) => {
  queueMicrotask(handlers.onOpen);
  return {
    close: () => {},
    isOpen: true,
    send: (raw: string) => {
      const { id, request } = JSON.parse(raw);
      sent.push(request);
      const answers: Record<string, unknown> = {
        ListMissions: { missions: [], workspaces: [] },
        ReadChannelRequests: { items },
        ReadGuildmaster: { missionId: "gm-a", threadId: "gm-thread" },
        ReadMission: detail,
        ReadThreadAnchors: [],
      };
      queueMicrotask(() =>
        handlers.onText(
          JSON.stringify(
            request._tag in answers
              ? { _tag: "Success", id, value: answers[request._tag] }
              : { _tag: "Failure", error: { kind: "NotFound", message: `No answer for ${request._tag}.` }, id },
          ),
        ),
      );
    },
  };
};

function Page({ client }: { client: ServiceClient }) {
  const [isOffline, setOffline] = useState(false);
  const [isBudgetOpen, setBudgetOpen] = useState(false);
  Object.assign(window, { harness: { client, opened, sent, setOffline } });
  return (
    <PageNavigation.Provider value={{ isChroniclerBudgetOpen: isBudgetOpen, onChroniclerBudget: setBudgetOpen, onPage: () => {}, page: null }}>
    <ThemeProvider>
      <HostMenuContext.Provider value={{ isActiveReachable: !isOffline } as never}>
        <ChroniclerConversation
          channel={{ id: "outpost-a" as never, name: "Outpost A" }}
          chrome={null}
          client={client}
          onOpenMission={(missionId) => opened.push(missionId)}
          onOpenThread={(missionId) => opened.push(missionId)}
          onOutpost={() => {}}
          outpostPath={null}
          viewing={null as never}
        />
      </HostMenuContext.Provider>
    </ThemeProvider>
    </PageNavigation.Provider>
  );
}

ServiceClient.connectThrough(open as never, "harness").then((client) =>
  createRoot(document.getElementById("root") as HTMLElement).render(<Page client={client} />),
);
