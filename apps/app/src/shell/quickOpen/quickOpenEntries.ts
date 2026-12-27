import type { MissionState, RealmCrest, ThreadState } from "@outlore/contracts";
import type { QuickOpenActionId } from "./quickOpenActions";

/** The section buckets Quick open groups ranked entries into. */
export type QuickOpenSection = "needs" | "recent" | "current" | "otherRealms" | "otherHosts" | "actions";

/** The sections a quest's row can stand in. */
export type QuickOpenQuestSection = Extract<QuickOpenSection, "needs" | "recent" | "current" | "otherRealms">;

/** Display titles for each Quick open section. */
export const quickOpenSectionLabels = {
  actions: "Actions",
  current: "This Realm",
  needs: "Needs you",
  otherHosts: "Other hosts",
  otherRealms: "Other Realms",
  recent: "Recent",
} as const satisfies Record<QuickOpenSection, string>;

/** A quest candidate passed into the Quick open ranker. */
export type QuickOpenQuestItem = {
  /** The Crest of the quest's Realm, drawn with the quests of other Realms. */
  readonly crest?: RealmCrest;
  readonly id: string;
  readonly outpostName: string | null;
  readonly realmId: string;
  readonly realmName: string;
  readonly state?: MissionState | ThreadState;
  readonly title: string;
  /** The quest's own top thread, which the entry and its Quick open command carry; the app opens the quest by its id. */
  readonly topThreadId?: string | null;
};

/** An errand of the current Realm that the host found by name. */
export type QuickOpenErrandItem = {
  readonly missionId: string;
  readonly outpostName: string | null;
  readonly questTitle: string;
  readonly state: ThreadState;
  readonly threadId: string;
  readonly title: string;
};

/** An Outpost candidate in the current Realm passed into the Quick open ranker. */
export type QuickOpenOutpostItem = {
  readonly id: string;
  readonly name: string;
  readonly realmId: string;
};

/** A cached Realm card from another host searched by name only. */
export type QuickOpenOtherHostRealm = {
  readonly hostId: string;
  readonly hostName: string;
  readonly isReachable: boolean;
  readonly realmId: string;
  readonly realmName: string;
};

/** A ranked entry rendered in the Quick open list. */
export type QuickOpenEntry =
  | {
      readonly _tag: "Quest";
      readonly crest?: RealmCrest;
      readonly id: string;
      readonly isCurrentRealm: boolean;
      readonly questId: string;
      readonly realmId: string;
      readonly realmName?: string;
      readonly section: QuickOpenQuestSection;
      readonly state?: MissionState | ThreadState;
      readonly subtitle: string;
      readonly title: string;
      readonly topThreadId: string | null;
    }
  | {
      readonly _tag: "Errand";
      readonly id: string;
      readonly missionId: string;
      readonly realmName?: string;
      readonly section: "current";
      readonly state: ThreadState;
      readonly subtitle: string;
      readonly threadId: string;
      readonly title: string;
    }
  | {
      readonly _tag: "Outpost";
      readonly id: string;
      readonly outpostId: string;
      readonly realmId: string;
      readonly realmName?: string;
      readonly section: "current";
      readonly state?: MissionState | ThreadState;
      readonly subtitle: string;
      readonly title: string;
    }
  | {
      readonly _tag: "OtherHostRealm";
      readonly hostId: string;
      readonly id: string;
      readonly isReachable: boolean;
      readonly realmId: string;
      readonly realmName?: string;
      readonly section: "otherHosts";
      readonly state?: MissionState | ThreadState;
      readonly subtitle: string;
      readonly title: string;
    }
  | {
      readonly _tag: "Action";
      readonly actionId: QuickOpenActionId;
      readonly id: QuickOpenActionId;
      readonly realmName?: string;
      readonly section: "actions";
      readonly state?: MissionState | ThreadState;
      readonly subtitle: null;
      readonly title: string;
    };

/** One contiguous section group of ranked Quick open entries. */
export type QuickOpenGroup = {
  readonly entries: readonly QuickOpenEntry[];
  readonly label: string;
  readonly section: QuickOpenSection;
};
