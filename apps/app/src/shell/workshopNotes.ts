import type { ConnectorCard, HarnessList, RemoteAccessView, ThreadPermissionMode } from "@outlore/contracts";
import { permissionModeLabels } from "../editors/permissionModes";
import { type SettingsSectionId, settingsSectionOf } from "../settings/settingsSections";

/** What the Workshop's list reads to say how each section stands; null or undefined until it is read. */
export type WorkshopFacts = {
  readonly connectors: ReadonlyArray<ConnectorCard> | null;
  readonly harnesses: HarnessList | null;
  readonly permissionMode: ThreadPermissionMode | undefined;
  readonly realmName: string;
  readonly remote: RemoteAccessView | null;
};

/** What a read says of now: nothing once it has failed, since what was read before may no longer stand. */
export const currentOf = <Value>({ data, error }: { readonly data: Value; readonly error: string | null }) =>
  error === null ? data : null;

const counted = (count: number, one: string, several: string) => `${count} ${count === 1 ? one : several}`;

/**
 * A harness the pickers offer: installed, and not signed out of every account. Some never say whether they are signed
 * in, and one whose accounts are not read yet lists none.
 */
const isReady = ({ accounts, problem }: HarnessList["harnesses"][number]) =>
  problem === null && (accounts.length === 0 || accounts.some((account) => account.signIn !== "SignedOut"));

const providersNoteOf = (harnesses: HarnessList | null) => {
  if (harnesses === null) return "Accounts for quests and errands";
  const ready = harnesses.harnesses.filter(isReady).length;
  return ready === 0 ? "None ready" : `${ready} ready`;
};

const connectorsNoteOf = (connectors: ReadonlyArray<ConnectorCard> | null) => {
  if (connectors === null) return "Tools quests can use";
  const connected = connectors.filter((connector) => connector.state === "Ready" && connector.isEnabled).length;
  return connected === 0 ? "None connected" : `${connected} connected`;
};

const remoteNoteOf = (remote: RemoteAccessView | null) => {
  if (remote === null) return "Paired devices";
  return remote.isEnabled ? `On, ${counted(remote.devices.length, "device", "devices")}` : "Off";
};

/** The line under each section of the Workshop's list: how it stands where that is known, else what it holds. */
export const workshopNoteOf = (id: SettingsSectionId, facts: WorkshopFacts): string => {
  const { permissionMode } = facts;
  const notes = {
    companions:
      permissionMode === undefined
        ? "Presets, backups and permissions"
        : `Presets, backups, ${permissionModeLabels[permissionMode]} by default`,
    connectors: connectorsNoteOf(facts.connectors),
    defaults: "Theme, light or dark, layout",
    limits: "Briefings, lore and budgets",
    messaging: "Errands and the talk between them",
    providers: providersNoteOf(facts.harnesses),
    realms: facts.realmName,
    remote: remoteNoteOf(facts.remote),
    reserves: settingsSectionOf("reserves").line,
    updates: "Version and releases",
  } satisfies Record<SettingsSectionId, string>;
  return notes[id];
};
