// The rows a change to apps/app/src/ui/listRow.tsx must not move, drawn with the app's own components and a fake
// client; every press is logged on `window.__log`. Built by build.ts, driven by drive.cjs.
import { createElement as h } from "react";
import { createRoot } from "react-dom/client";
import { View } from "react-native";
import { ThemeProvider } from "app-source/foundation/theme";
import { PhoneOutpostRow } from "app-source/shell/phoneOutpostRow";
import { QuestTreeLines } from "app-source/shell/questListRows";

const log: string[] = [];
(window as any).__log = log;
const zero = { cacheCreation: 0, cacheRead: 0, input: 0, output: 0 };
const mission = (changes: object = {}) => ({
  budget: { limits: { cost: null, tokens: null }, spent: { cost: 0, tokens: 0 } },
  consumption: { earlierTurns: 0, estimated: 0, reported: 0, tokens: zero, turns: 1, unpricedTurns: 0 },
  harness: "claude", id: "quest", isEmpty: false, isTitleByUser: true, lastActivityAt: 0,
  lastExchange: { owner: null, reply: null }, model: "default", pinnedAt: null, prompt: null, ritual: null,
  runningCount: 0, state: "Resting", threadCount: 1, title: "Roadmap", topThreadId: "top", usage: zero,
  workspaceId: null, workspaceName: null, ...changes,
});
const thread = (id: string, title: string, parentId: string | null, depth: number) => ({
  depth, harness: "claude", id, isAside: false, isOpenedByAgent: false, lastActivityAt: 0,
  lastExchange: { owner: null, reply: null }, model: "default", openedAt: 0, parentId, shownState: "Resting",
  state: "Resting", title,
});
const tree = [thread("top", "Roadmap", null, 0), thread("run", "First errand", "top", 1), thread("child", "A much longer follow-up errand title that has to be cut short because the row is narrow and it goes on", "run", 2)];
const client: any = {
  request: async (request: any) => {
    if (request._tag === "ReadThreadTree") return tree;
    log.push("request " + request._tag);
    if (request._tag === "PreviewEnding") return { question: "End it?", snapshot: "s", threads: [], running: [] };
    return null;
  },
  subscribe: () => () => {},
};
const common = {
  client, now: 100000,
  onOpen: (id: string) => log.push("open " + id),
  onOpenThread: (_: string, id: string) => log.push("openThread " + id),
  onToggle: (id: string) => log.push("toggle " + id),
  shouldShowAgentThreads: true,
};
const ritual = { id: "ritual", isOn: true, lastRunState: "Underway", nextRunAt: null, schedule: { _tag: "Daily", time: "07:00" } };
const App = () =>
  h(ThemeProvider, null,
    h(View, { style: { width: 560, padding: 10, gap: 2, backgroundColor: "#1b1f27" } },
      h(QuestTreeLines, { ...common, collapsed: new Set(), mission: mission({ threadCount: 3 }) }),
      h(QuestTreeLines, { ...common, collapsed: new Set(["empty"]), mission: mission({ id: "empty", isEmpty: true, title: "Empty quest" }) }),
      h(QuestTreeLines, { ...common, collapsed: new Set(), isArchived: true, mission: mission({ id: "old", title: "Archived quest" }) }),
      h(QuestTreeLines, { ...common, collapsed: new Set(), mission: mission({ id: "rit", ritual, threadCount: 3, title: "Digest" }) }),
      h(View, { style: { width: 300 } },
        h(PhoneOutpostRow, { note: "2 quests", onOpen: () => log.push("openOutpost"), onTogglePin: () => log.push("pinOutpost"), outpost: { id: "o", name: "Forge", pinnedAt: null } }),
        h(PhoneOutpostRow, { note: "1 quest", onOpen: () => {}, onTogglePin: () => {}, outpost: { id: "o2", name: "Pinned forge", pinnedAt: 1 } }),
      ),
    ),
  );
createRoot(document.getElementById("root")!).render(h(App));
