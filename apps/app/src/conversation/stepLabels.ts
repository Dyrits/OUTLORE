import { type Activity, type FileChange, readFileSummary } from "@outlore/contracts";
import { clockOf } from "../foundation/formatting";
import { countedOf } from "../foundation/labels";
import type { Step } from "./entries";

/** A reported call's line as it is read aloud, such as "Read a file /work/a.ts · 10:41 AM". */
export const callTextOf = (activity: Activity, at: number) =>
  [`${activity.summary} ${activity.detail}`.trim(), clockOf(at)].join(" · ");

/** A modified file's counts as they read beside its step, such as "+3" and "−1"; null when the host could not know them. */
export const changeCountsOf = (change: FileChange) =>
  change.added === null || change.removed === null
    ? null
    : { added: `+${change.added}`, removed: `\u2212${change.removed}` };

// An action on a file names the harness's tool and then the file, such as "Edit /work/a.ts", at the start of its details.
const fileAction = /^(Read|Edit|MultiEdit|Write|NotebookEdit) (.+)$/;

/** The files one step read or changed. A call that was asked about shows only as its action, so both are read. */
const fileUsesOf = (step: Step): ReadonlyArray<{ file: string; verb: "changed" | "read" }> => {
  if (step._tag === "Call") {
    const { change, detail, id, summary } = step.activity;
    if (change === undefined && summary !== readFileSummary) return [];
    return [{ file: detail || id, verb: change === undefined ? "read" : "changed" }];
  }
  if (step.question.source !== "Harness") return [];
  const [, tool, files] = fileAction.exec(step.question.details.split("\n")[0] ?? "") ?? [];
  if (tool === undefined || files === undefined) return [];
  return files.split(", ").map((file) => ({ file, verb: tool === "Read" ? "read" : "changed" }));
};

// A target cut short ends with an ellipsis and stands for a path that starts as it does.
const isCutFrom = (short: string, full: string) =>
  short !== full && short.endsWith("…") && full.startsWith(short.slice(0, -1).trimEnd());

/**
 * How many files these names stand for. One file can be named twice: cut short by its call and whole by its action, or
 * relative to the workspace beside its absolute path.
 */
const fileCountOf = (names: ReadonlyArray<string>) => {
  const distinct = [...new Set(names)];
  return distinct.filter(
    (name) =>
      !distinct.some((other) => isCutFrom(name, other)) &&
      !(!name.startsWith("/") && distinct.some((other) => other.endsWith(`/${name}`))),
  ).length;
};

/** What a turn's steps touched, such as "read 2 files, changed 1 file", each file counted once; empty when neither. */
export const touchedFilesOf = (steps: ReadonlyArray<Step>) => {
  const uses = steps.flatMap(fileUsesOf);
  return (["read", "changed"] as const)
    .flatMap((verb) => {
      const count = fileCountOf(uses.filter((use) => use.verb === verb).map((use) => use.file));
      return count === 0 ? [] : [`${verb} ${countedOf(count, "file")}`];
    })
    .join(", ");
};
