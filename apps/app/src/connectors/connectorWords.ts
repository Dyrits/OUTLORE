import type {
  ApplePermissionStatus,
  ConnectorCard,
  ConnectorState,
  ConnectorToolCard,
  ConnectorToolClass,
} from "@outlore/contracts";

// The words and small decisions of the Charter's connector cards (connectors specification: Install, connect, enable;
// A connector's tools; Apple apps). Plain code, unit-tested; the screens only draw them.

/** Where a connector stands, in a few words. */
export const connectorStateLabels = {
  NeedsConnecting: "Needs connecting",
  NeedsMac: "Needs a Mac",
  NotInstalled: "Not installed",
  Ready: "Ready",
  Removing: "Being removed",
} satisfies Record<ConnectorState, string>;

/**
 * What a connector's tile says at its end: a state it is in, or the step its page asks for. A tile only opens the page,
 * where the step is taken.
 */
export const connectorTileOf = ({ state }: Pick<ConnectorCard, "state">) => {
  if (state === "Ready") return { isDone: true, isStep: false, label: "Connected" };
  if (state === "NeedsConnecting") return { isDone: false, isStep: true, label: "Connect" };
  if (state === "NotInstalled") return { isDone: false, isStep: true, label: "Add" };
  return { isDone: false, isStep: false, label: connectorStateLabels[state] };
};

/** Whether a connector answers what was typed in the search box, by its name or what it does. */
export const isConnectorSought = (card: Pick<ConnectorCard, "description" | "name">, typed: string) => {
  const sought = typed.trim().toLowerCase();
  return `${card.name}\n${card.description}`.toLowerCase().includes(sought);
};

/** Whether a tool runs unasked or asks: the catalog's classification, never the server's own claim. */
export const toolClassLabels = {
  Read: "Runs without asking",
  Unclassified: "Asks first · not classified",
  Write: "Asks first",
} satisfies Record<ConnectorToolClass, string>;

/** Whether the connector is installed, so it has switches, tools and a Remove. */
export const isInstalledCard = (card: Pick<ConnectorCard, "state">) =>
  card.state !== "NotInstalled" && card.state !== "NeedsMac";

/** Whether the connector can be installed here: it is offered and not waiting on a Mac this host is not. */
export const canInstallCard = (card: Pick<ConnectorCard, "state">) => card.state === "NotInstalled";

/** The tools a card lists: all of them, or for a connector with apps, those of the apps chosen. */
export const toolsShownOf = (card: Pick<ConnectorCard, "apps" | "tools">): ReadonlyArray<ConnectorToolCard> => {
  if (card.apps.length === 0) return card.tools;
  const chosen = new Set(card.apps.filter((app) => app.isChosen).map((app) => app.id));
  return card.tools.filter((tool) => tool.app !== null && chosen.has(tool.app));
};

/** A group of tools under one heading: an app's, or the whole connector's when it has no apps. */
export type ToolGroup = { readonly heading: string | null; readonly tools: ReadonlyArray<ConnectorToolCard> };

/** The tools shown, grouped by app in the order the apps are offered; one group with no heading when there are no apps. */
export const toolGroupsOf = (card: Pick<ConnectorCard, "apps" | "tools">): ReadonlyArray<ToolGroup> => {
  const shown = toolsShownOf(card);
  if (card.apps.length === 0) return shown.length === 0 ? [] : [{ heading: null, tools: shown }];
  return card.apps
    .map((app) => ({ heading: app.name, tools: shown.filter((tool) => tool.app === app.id) }))
    .filter((group) => group.tools.length > 0);
};

/** What the Tools fold says it holds: how many tools, and how many of them are switched off. */
export const toolsSummaryOf = (tools: ReadonlyArray<ConnectorToolCard>) => {
  const offCount = tools.filter((tool) => !tool.isOn).length;
  const count = `${tools.length} ${tools.length === 1 ? "tool" : "tools"}`;
  return offCount === 0 ? count : `${count} · ${offCount} off`;
};

/** The apps the owner has chosen, by id, in the order they are offered. */
export const chosenAppsOf = (card: Pick<ConnectorCard, "apps">) =>
  card.apps.filter((app) => app.isChosen).map((app) => app.id);

/** The address to send with an install, or null when the field is empty, holds the default server's, or the card has no server of its own. */
export const installAddressOf = (card: Pick<ConnectorCard, "instance">, typed: string): string | null => {
  const address = typed.trim();
  return card.instance === undefined || address === "" || address === card.instance.defaultUrl ? null : address;
};

/** The apps after one is switched on or off, in the order they are offered, for `ChooseAppleApps`. */
export const appsAfterToggle = (card: Pick<ConnectorCard, "apps">, appId: string, isChosen: boolean) =>
  card.apps.filter((app) => (app.id === appId ? isChosen : app.isChosen)).map((app) => app.id);

/** What one app's macOS permission says, and where to change a refusal. */
export const permissionLabels = {
  Allowed: "Allowed at last check",
  NotAllowed: "Not allowed by macOS. Change it in System Settings, Privacy & Security, Automation.",
  NotAskedYet: "Permission not confirmed. Run the check on the computer.",
} satisfies Record<ApplePermissionStatus, string>;

/** Messages uses the vendored server's imsg helper, which needs Full Disk Access. */
export const applePermissionLabelOf = (app: string, status: ApplePermissionStatus) =>
  app === "messages" && status !== "Allowed"
    ? "Check on the computer. Messages needs the imsg helper and Full Disk Access in System Settings, Privacy & Security."
    : permissionLabels[status];

/** The words in place of the button that asks macOS, on a paired device: only the host's own window may ask. */
export const remotePermissionNote =
  "Permission needed on the computer. Only that computer's own window can ask macOS; the switches above work from here.";

/** The words in place of the browser sign-in button on a paired device: loopback OAuth callbacks run on the host. */
export const remoteOAuthNote = "Browser sign-in runs on the host computer. Open Outlore on that computer to sign in.";

/** The line that asks the owner to confirm the notice before installing. */
export const noticeConfirmLabel = "I have read this";

/** What removing a connector forgets, said before the owner confirms. */
export const removalWarning =
  "Removing it forgets its switches, its secret in the Vault and its standing permissions. Calls underway stop at once.";
