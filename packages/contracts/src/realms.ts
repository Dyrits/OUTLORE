import { Schema } from "effect";
import { CompanionPresets, Tier } from "./companions.ts";
import { MissionId, RealmId, ThreadId, WorkspaceId } from "./ids.ts";
import { ThreadState } from "./records.ts";

// Top-level Realm workspaces on one host (realm-workspaces, CHG-0863 to CHG-0868, ADR 0030).

/** The identifier of the default Iskios Realm created by migration 0085. */
export const defaultRealmId = RealmId.make("iskios");

/** The display name of the default Realm created by migration 0085. */
export const defaultRealmName = "Iskios";

/** A Realm's display name, unique among active Realms on its host. */
export const RealmName = Schema.Trim.check(Schema.isMinLength(1), Schema.isMaxLength(80));

/** A color angle in degrees, 0 to 360. */
export const Hue = Schema.Number.check(Schema.isGreaterThanOrEqualTo(0), Schema.isLessThanOrEqualTo(360));

/** A fraction from 0 to 1. */
export const UnitInterval = Schema.Number.check(Schema.isGreaterThanOrEqualTo(0), Schema.isLessThanOrEqualTo(1));

/** A Realm's shield emblem and hue (0–360). */
export const RealmCrest = Schema.Struct({
  emblem: Schema.String.check(Schema.isMinLength(1), Schema.isMaxLength(40)),
  hue: Hue,
});
export type RealmCrest = typeof RealmCrest.Type;

/** The seven built-in / MIT-licensed Classic themes with official Light and Dark pairs (CHG-0868). */
export const ClassicThemeName = Schema.Literals([
  "One",
  "Iskios",
  "BlackAndWhite",
  "Catppuccin",
  "RosePine",
  "Flexoki",
  "TokyoNight",
]);
export type ClassicThemeName = typeof ClassicThemeName.Type;

/** Gradient shape for a Custom Realm theme. */
export const GradientType = Schema.Literals(["Linear", "Radial", "Angular"]);
export type GradientType = typeof GradientType.Type;

/** One color stop in a 2-to-3 stop Custom theme gradient. */
export const GradientStop = Schema.Struct({
  hue: Hue,
  lightness: Schema.optionalKey(UnitInterval),
  position: UnitInterval,
});
export type GradientStop = typeof GradientStop.Type;

/** Optional 2-to-3 stop gradient for a Custom theme. */
export const CustomThemeGradient = Schema.Struct({
  angle: Schema.optionalKey(Hue),
  stops: Schema.Array(GradientStop).check(Schema.isMinLength(2), Schema.isMaxLength(3)),
  type: GradientType,
});
export type CustomThemeGradient = typeof CustomThemeGradient.Type;

/** A Realm's theme: either one of the seven Classic presets or a Custom OKLCH theme (CHG-0868). */
export const RealmTheme = Schema.Union([
  Schema.TaggedStruct("Classic", { name: ClassicThemeName }),
  Schema.TaggedStruct("Custom", {
    base: ClassicThemeName,
    contrast: UnitInterval,
    gradient: Schema.NullOr(CustomThemeGradient),
    hue: Hue,
    intensity: UnitInterval,
    texture: UnitInterval,
  }),
]);
export type RealmTheme = typeof RealmTheme.Type;

/** A Realm's color-scheme preference. */
export const RealmLook = Schema.Literals(["System", "Light", "Dark"]);
export type RealmLook = typeof RealmLook.Type;

/** The Crest of the seeded Iskios Realm. */
export const defaultRealmCrest: RealmCrest = { emblem: "compass", hue: 38 };

/** The theme of the seeded Iskios Realm. */
export const defaultRealmTheme: RealmTheme = { _tag: "Classic", name: "Iskios" };

/** The color-scheme preference of the seeded Iskios Realm. */
export const defaultRealmLook: RealmLook = "System";

/** Whether a Realm's theme and Look are still the ones Iskios is seeded with. */
export const isSeededRealmAppearance = (appearance: {
  readonly look: RealmLook;
  readonly theme: RealmTheme;
}): boolean =>
  appearance.look === defaultRealmLook &&
  appearance.theme._tag === "Classic" &&
  defaultRealmTheme._tag === "Classic" &&
  appearance.theme.name === defaultRealmTheme.name;

/** A top-level Realm workspace stored on its host. */
export const Realm = Schema.Struct({
  archivedAt: Schema.NullOr(Schema.Number),
  createdAt: Schema.Number,
  crest: RealmCrest,
  defaultCompanion: Schema.NullOr(Tier),
  id: RealmId,
  look: RealmLook,
  name: Schema.String,
  position: Schema.Number,
  presets: Schema.NullOr(CompanionPresets),
  theme: RealmTheme,
});
export type Realm = typeof Realm.Type;

/**
 * Counts shown in the confirmation warning before deleting a non-empty Realm (CHG-0865, CHG-0954): every Outpost and
 * quest the Realm keeps, Rituals and archived ones included, the lore of the Realm and its Outposts, and any messages
 * in the Realm's Borderlands conversation.
 */
export const RealmDeletePreview = Schema.Struct({
  borderlandsMessageCount: Schema.Number,
  loreCount: Schema.Number,
  outpostCount: Schema.Number,
  questCount: Schema.Number,
});
export type RealmDeletePreview = typeof RealmDeletePreview.Type;

/** One quest or errand row in a Realm's Needs you or Running sidebar section. */
export const RealmActivityRow = Schema.Struct({
  errandCount: Schema.Number,
  isErrand: Schema.Boolean,
  missionId: MissionId,
  outpostId: Schema.NullOr(WorkspaceId),
  outpostName: Schema.NullOr(Schema.String),
  since: Schema.Number,
  state: ThreadState,
  threadId: ThreadId,
  title: Schema.String,
});
export type RealmActivityRow = typeof RealmActivityRow.Type;

/** What the sidebar's Needs you and Running sections show for one Realm. */
export const RealmActivity = Schema.Struct({
  needsYou: Schema.Array(RealmActivityRow),
  running: Schema.Array(RealmActivityRow),
});
export type RealmActivity = typeof RealmActivity.Type;

/**
 * One Realm as a watching device sees it (realm-workspaces, Batch 5, ADR 0034): its card, and how many items need the
 * owner there, unread messages left out (CHG-0954).
 */
export const RealmWatchCard = Schema.Struct({
  crest: RealmCrest,
  id: RealmId,
  look: RealmLook,
  name: Schema.String,
  needsOwner: Schema.Number,
  position: Schema.Number,
  theme: RealmTheme,
});
export type RealmWatchCard = typeof RealmWatchCard.Type;

/** What a watched host tells a watching device: its active Realms in display order, each with its needs-you count. */
export const RealmWatchView = Schema.Struct({
  realms: Schema.Array(RealmWatchCard),
});
export type RealmWatchView = typeof RealmWatchView.Type;

/** One errand found by name for Quick open: where to open it, and the quest and Outpost it belongs to. */
export const ErrandMatch = Schema.Struct({
  missionId: MissionId,
  outpostId: Schema.NullOr(WorkspaceId),
  outpostName: Schema.NullOr(Schema.String),
  questTitle: Schema.String,
  state: ThreadState,
  threadId: ThreadId,
  title: Schema.String,
});
export type ErrandMatch = typeof ErrandMatch.Type;
