import type { Message, MissionDetail, ThreadSummary } from "@outlore/contracts";

// Pure rules for read-only errands in the wide window (Task 38, Batch 3c, CHG-0954).

/**
 * Whether a thread is drawn read-only (no composer): true in the wide window for any errand or Ritual run
 * that is not an aside. Asides keep their composer; narrow windows and phones keep their composer.
 */
export const isReadOnlyErrandOf = (
  thread: Pick<MissionDetail["thread"], "parentId">,
  summary: Pick<ThreadSummary, "isAside"> | undefined,
  isWide: boolean,
): boolean => isWide && thread.parentId !== null && summary?.isAside !== true;

/** Whether a read-only errand never received any message, so only Delete is offered. */
export const isEmptyReadOnlyErrandOf = (isReadOnly: boolean, messages: ReadonlyArray<Pick<Message, "id">>): boolean =>
  isReadOnly && messages.length === 0;

/** Which thread's composer receives comments written on messages in this thread: the quest's for a read-only errand. */
export const commentTargetThreadIdOf = (
  detail: {
    readonly mission: Pick<MissionDetail["mission"], "topThreadId">;
    readonly thread: Pick<MissionDetail["thread"], "id">;
  },
  isReadOnly: boolean,
): MissionDetail["thread"]["id"] => (isReadOnly ? detail.mission.topThreadId : detail.thread.id);
