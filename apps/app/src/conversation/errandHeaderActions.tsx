import type { ThreadId, ThreadState } from "@outlore/contracts";
import type { StyleProp, ViewStyle } from "react-native";
import type { ServiceClient } from "../foundation/client";
import { ArchiveButton } from "../ui/archiveButton";
import { DoneButton } from "../ui/doneButton";

/** Marks an errand done, or takes the mark back where it already is. */
export const toggleDoneOf = (client: ServiceClient, threadId: ThreadId, state: ThreadState) =>
  client.request({ _tag: state === "Fulfilled" ? "ReopenThread" : "MarkThreadDone", threadId });

/** Archives an errand; an empty one is deleted by it, and `onDeleted` then runs. */
export const archiveErrandOf = (client: ServiceClient, threadId: ThreadId, isEmpty: boolean, onDeleted?: () => void) =>
  client.request({ _tag: "ArchiveThread", threadId }).then(() => (isEmpty ? onDeleted?.() : undefined));

/** An errand's Mark as done checkbox and archive button, as the lists and cards of errands draw them. */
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
