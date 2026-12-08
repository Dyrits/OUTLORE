import {
  type CreateRealm,
  defaultRealmCrest,
  defaultRealmLook,
  defaultRealmTheme,
  type RealmCrest,
  type RealmLook,
  type RealmTheme,
} from "@outlore/contracts";
import { type CrestSearchEntry, shuffledCrestOf } from "../crest";
import { localHostKey } from "../realms";

// The Create Realm form's pure side (realm-workspaces, Realms): the draft it edits and the request it stands for.

/** What a Create Realm form edits before it can be sent. */
export type RealmCreationDraft = {
  readonly crest: RealmCrest;
  readonly look: RealmLook;
  readonly name: string;
  readonly theme: RealmTheme;
};

/** The draft a Create Realm form starts from: a Crest picked at random from `entries`, or Iskios's when there is none, on the seeded theme and Look. */
export const initialRealmCreationDraftOf = (
  entries: ReadonlyArray<CrestSearchEntry>,
  random: () => number = Math.random,
): RealmCreationDraft => ({
  crest: { number: shuffledCrestOf(entries, defaultRealmCrest.number, random) ?? defaultRealmCrest.number },
  look: defaultRealmLook,
  name: "",
  theme: defaultRealmTheme,
});

/** The CreateRealm request a draft stands for, trimmed as the service trims it. */
export const createRealmRequestOf = (draft: RealmCreationDraft): typeof CreateRealm.Type => ({
  _tag: "CreateRealm",
  crest: draft.crest,
  look: draft.look,
  name: draft.name.trim(),
  theme: draft.theme,
});

/** One computer a new Realm can live on, as the dialog lists it. */
export type CreationHost = {
  /** The host as the device's Realm cards key it. */
  readonly key: string;
  readonly label: string;
  readonly name: string;
};

/** The hosts a Realm can be created on: this computer, where the window has one, ahead of the paired hosts. */
export const creationHostsOf = ({
  computerName,
  hasLocalComputer,
  hosts,
}: {
  readonly computerName: string;
  readonly hasLocalComputer: boolean;
  readonly hosts: ReadonlyArray<{ readonly id: string; readonly name: string }>;
}): ReadonlyArray<CreationHost> => [
  ...(hasLocalComputer ? [{ key: localHostKey, label: `${computerName} (this computer)`, name: computerName }] : []),
  ...hosts.map((host) => ({ key: host.id, label: host.name, name: host.name })),
];
