import {
  type CompanionChoice,
  companionTokensOf,
  type Mentionable,
  type MentionKind,
  type MentionReference,
  type MentionToken,
  mentionLabelOf,
  mentionTokenOf,
  messageMarks,
  pathTokensOf,
  referenceOf,
  referenceTokensOf,
  type Skill,
  skillTokensOf,
  type WorkspaceEntry,
} from "@outlore/contracts";
import type { Chip } from "./chipEditorTypes";
import type { ChipKind } from "./chips";

// Where the chips of a sent message sit in its text, kept apart from the drawing so it can be checked without a screen.

/** The icon each kind of mention draws, drawn from the kinds the `#` mark declares (`messageMarks.mention.chipKinds`). */
const chipKinds = { outpost: "outpost", quest: "quest", "side-quest": "errand" } as const satisfies Record<
  MentionKind,
  (typeof messageMarks.mention.chipKinds)[number]
>;

/** The chip a quest, errand, or outpost is as a choice in the list and in the message: its icon, label, and token. */
export const chipOfMentionable = (mentionable: Mentionable): Chip => ({
  kind: chipKinds[mentionable.kind],
  label: mentionLabelOf(mentionable),
  token: mentionTokenOf(mentionable),
});

/** Where a chip sits in a text, from its `$`, `+`, or `#` to the end of its token, and what it draws. */
type ChipPlace = {
  readonly end: number;
  readonly kind: ChipKind;
  readonly label: string;
  readonly start: number;
};

/** What a text's chips are drawn from; `mentionables` is null while the quests and outposts load. */
type ChipSource = {
  /** The models the `@` menu offers, to name a Companion's chip; null or absent while they load, when its model's identifier stands for it. */
  readonly companions?: ReadonlyArray<CompanionChoice> | null;
  /** What each `+`-path names in the workspace; a path missing here is plain text. */
  readonly entries: ReadonlyMap<string, WorkspaceEntry["kind"]>;
  readonly mentionables: ReadonlyArray<Mentionable> | null;
  readonly skills: ReadonlyArray<Skill>;
};

/** The label of a reference: its name, or what is known of it while loading, or that it is gone. */
const labelOfReference = (reference: MentionReference, mentionables: ReadonlyArray<Mentionable> | null) => {
  // Still loading, the chip says what kind of thing it names; an archived or deleted one says it is gone.
  if (mentionables === null) return reference.kind;
  const found = mentionables.find((each) => each.kind === reference.kind && each.id === reference.id);
  return found === undefined ? `${reference.kind} no longer open` : chipOfMentionable(found).label;
};

/** `text` without the start of a reference token that a length limit cut before its id. */
const withoutCutToken = (text: string) =>
  text.replace(/(^|\s)#([a-z-]*:?)…$/, (word, before: string, head: string) =>
    Object.keys(chipKinds).some((kind) => `${kind}:`.startsWith(head)) ? `${before}…` : word,
  );

/**
 * A one-line quote with each quest, errand, or outpost token replaced by its name, for lines that draw no chips. A token
 * cut short by the quote's length limit is said by its kind.
 */
export const namedReferencesOf = (text: string, mentionables: ReadonlyArray<Mentionable> | null) =>
  [...referenceTokensOf(text)].reverse().reduce((current, token) => {
    const reference = referenceOf(token.path);
    if (reference === null) return current;
    // A clipped id names nothing, so an ellipsis after an id something answers to is the writer's own.
    const isCut =
      current.slice(token.end) === "…" &&
      !mentionables?.some((each) => each.kind === reference.kind && each.id === reference.id);
    const label = isCut ? reference.kind : labelOfReference(reference, mentionables);
    return `${current.slice(0, token.start)}${label}${current.slice(token.end)}`;
  }, withoutCutToken(text));

/** The label of a Companion's chip: its model's name where the menu knows it, else the identifier the message holds. */
const labelOfCompanion = (
  token: { readonly accountId: string | null; readonly harness: string; readonly model: string },
  companions: ReadonlyArray<CompanionChoice> | null | undefined,
) =>
  companions?.find(
    (choice) =>
      choice.harness === token.harness && choice.accountId === token.accountId && choice.model === token.model,
  )?.modelLabel ?? token.model;

/** The chosen names, paths, references, and Companions in a text, in order, each with the icon and label it draws as a chip. */
export const chipsOf = (text: string, source: ChipSource): ReadonlyArray<ChipPlace> =>
  [
    ...skillTokensOf(text)
      .filter((token) => source.skills.some((skill) => skill.name === token.name))
      .map((token) => ({
        end: token.end,
        kind: messageMarks.skill.chipKinds[0],
        label: token.name,
        start: token.start,
      })),
    ...referenceTokensOf(text).flatMap((token: MentionToken): ReadonlyArray<ChipPlace> => {
      const reference = referenceOf(token.path);
      return reference === null
        ? []
        : [
            {
              end: token.end,
              kind: chipKinds[reference.kind],
              label: labelOfReference(reference, source.mentionables),
              start: token.start,
            },
          ];
    }),
    ...companionTokensOf(text).map(
      (token): ChipPlace => ({
        end: token.end,
        kind: messageMarks.companion.chipKinds[0],
        label: labelOfCompanion(token, source.companions),
        start: token.start,
      }),
    ),
    ...pathTokensOf(text).flatMap((token: MentionToken): ReadonlyArray<ChipPlace> => {
      const kind = source.entries.get(token.path);
      return kind === undefined ? [] : [{ end: token.end, kind, label: token.path, start: token.start }];
    }),
  ].sort((first, second) => first.start - second.start);
