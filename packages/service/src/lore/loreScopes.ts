import type { LoreScope } from "@outlore/contracts";

// The lore scopes (scoped-intel; realm-workspaces, Realm scopes): what a thread names in its tools, and what
// each stored scope is worth in width, rank, and words. One table per concern, so a new scope is one edit here.

/** The scopes a thread names in its lore tools; mission is the top thread's scope. */
export const toolScopes = ["thread", "mission", "workspace", "realm", "global"] as const;
export type ToolScope = (typeof toolScopes)[number];

/** The tool scopes in words, for descriptions and refusals: "thread, mission, workspace, realm, or global". */
export const toolScopeWords = `${toolScopes.slice(0, -1).join(", ")}, or ${toolScopes.at(-1)}`;

/** What a scope's words read of a lore entry or a change: the places that name it. */
export type ScopeSubject = {
  readonly isTopThread: boolean;
  readonly missionTitle: string | null;
  readonly realmName: string | null;
  readonly threadTitle: string | null;
  readonly workspaceName: string | null;
};

type ScopeInfo = {
  /** The scope in words for a thread's tool answers. */
  readonly agentLabel: (subject: ScopeSubject) => string;
  /** The scope in words for the owner and for threads. */
  readonly label: (subject: ScopeSubject) => string;
  /** Where it sorts in a thread's lookup, smallest first, given the position of its thread in the thread's chain. */
  readonly rank: (threadPosition: number) => number;
  /** The tool scope that names it. */
  readonly toolScope: (isTopThread: boolean) => ToolScope;
  /** How wide it is, from a thread (0) to the whole mission (1), an Outpost (2), a Realm (3), and everywhere (4). */
  readonly width: (isTopThread: boolean) => number;
};

/** The stored scopes, each with its width, rank, tool name, and words; the compiler reports a scope missing here. */
export const scopeInfo = {
  Global: {
    agentLabel: () => "global",
    label: () => "Global",
    rank: () => 2e6,
    toolScope: () => "global",
    width: () => 4,
  },
  Realm: {
    agentLabel: () => "realm",
    label: (subject) => `Realm ${subject.realmName ?? ""}`,
    rank: () => 1.5e6,
    toolScope: () => "realm",
    width: () => 3,
  },
  Thread: {
    agentLabel: (subject) => (subject.isTopThread ? "quest" : `errand "${subject.threadTitle ?? ""}"`),
    label: (subject) =>
      subject.isTopThread
        ? `Quest "${subject.missionTitle ?? ""}"`
        : `Errand "${subject.threadTitle ?? "a deleted errand"}"`,
    rank: (threadPosition) => threadPosition,
    toolScope: (isTopThread) => (isTopThread ? "mission" : "thread"),
    width: (isTopThread) => (isTopThread ? 1 : 0),
  },
  Workspace: {
    agentLabel: () => "outpost",
    label: (subject) => `Outpost ${subject.workspaceName ?? ""}`,
    rank: () => 1e6,
    toolScope: () => "workspace",
    width: () => 2,
  },
} as const satisfies Record<LoreScope, ScopeInfo>;
