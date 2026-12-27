import type { MissionDetail, ThreadId, ThreadState } from "@outlore/contracts";
import type { StyleProp, ViewStyle } from "react-native";
import type { ServiceClient } from "../foundation/client";
import { ArchiveButton } from "../ui/archiveButton";
import { DoneButton } from "../ui/questHeaderButtons";
import { hasErrandActions } from "./errandHeaderRules";

/** Marks an errand done, or takes the mark back where it already is. */
export const toggleDoneOf = (client: ServiceClient, threadId: ThreadId, state: ThreadState) =>
  client.request({ _tag: state === "Fulfilled" ? "ReopenThread" : "MarkThreadDone", threadId });

/** Archives an errand; an empty one is deleted by it, and `onDeleted` then runs. */
export const archiveErrandOf = (client: ServiceClient, threadId: ThreadId, isEmpty: boolean, onDeleted?: () => void) =>
  client.request({ _tag: "ArchiveThread", threadId }).then(() => (isEmpty ? onDeleted?.() : undefined));

/** Shows the active errand's own archive and completion controls using the quest header icons. */
export function ErrandHeaderActions({
  act,
  client,
  detail,
  onSelect,
}: {
  act: (request: Promise<unknown>) => Promise<void>;
  client: ServiceClient;
  detail: MissionDetail;
  onSelect: (threadId: ThreadId) => void;
}) {
  if (!hasErrandActions(detail)) return null;
  const { thread } = detail;
  const isEmpty = detail.threads.find((candidate) => candidate.id === thread.id)?.isEmpty === true;
  return (
    <ErrandEndingButtons
      act={(work) => void act(work())}
      client={client}
      isEmpty={isEmpty}
      // A deleted errand leaves its pane for the conversation it hung from.
      onDeleted={() => thread.parentId !== null && onSelect(thread.parentId)}
      state={thread.state}
      threadId={thread.id}
    />
  );
}

export function ErrandEndingButtons({
  act,
  client,
  isDisabled = false,
  isEmpty = false,
  onDeleted,
  state,
  style,
  threadId,
  title,
}: {
  act: (work: () => Promise<unknown>) => void;
  client: ServiceClient;
  isDisabled?: boolean;
  /** Whether the errand holds nothing of its own, so archiving it deletes it. */
  isEmpty?: boolean;
  /** Called once an empty errand has been deleted. */
  onDeleted?: () => void;
  state: ThreadState;
  style?: StyleProp<ViewStyle>;
  threadId: ThreadId;
  title?: string;
}) {
  const isDone = state === "Fulfilled";
  const doneLabel = isDone ? "Mark as not done" : "Mark as done";
  return (
    <>
      <DoneButton
        isDisabled={isDisabled}
        isDone={isDone}
        label={title === undefined ? doneLabel : `${doneLabel}: ${title}`}
        onPress={() => act(() => toggleDoneOf(client, threadId, state))}
        style={style}
      />
      <ArchiveButton
        isDelete={isEmpty}
        isDisabled={isDisabled}
        label={`${isEmpty ? "Delete" : "Archive"} errand${title === undefined ? "" : `: ${title}`}`}
        onPress={() => act(() => archiveErrandOf(client, threadId, isEmpty, onDeleted))}
        style={style}
      />
    </>
  );
}
