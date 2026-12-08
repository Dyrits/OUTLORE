import { type ReactElement, type RefObject, useCallback, useEffect, useRef, useState } from "react";
import type { FlatList } from "react-native";
import type { ServiceClient } from "../foundation/client";
import { type ChronicleTarget, targetIndexOf } from "./chronicleTarget";
import { type Entry, newestFirstOf } from "./entries";

/** The reply a thread is writing, while the service streams it. */
export function useDraft(client: ServiceClient, threadId: string | null) {
  const [draft, setDraft] = useState("");
  useEffect(() => {
    // A screen opened mid-reply starts from the text the connection has been told so far.
    setDraft(threadId === null ? "" : client.draftOf(threadId));
    const unsubscribe = client.subscribeDrafts((id, text) => {
      if (id === threadId) setDraft(text);
    });
    return () => {
      unsubscribe();
    };
  }, [client, threadId]);
  return draft;
}

/** Opens the feed at its newest entry and lets the composer return there after a send. */
export function useFollowNewest(entries: ReadonlyArray<Entry>, target: ChronicleTarget | null = null) {
  const list = useRef<FlatList<Entry>>(null);
  const handled = useRef<ChronicleTarget | null>(null);
  const retry = useRef<ReturnType<typeof setTimeout> | null>(null);
  const attempts = useRef(0);
  // The rows the list actually draws, newest first, when something other than `entries` is merged into them.
  const rows = useRef<ReadonlyArray<{ readonly key: string }> | null>(null);
  /** Turns an index into the newest-first entries into an index into the drawn rows. */
  const rowIndexOf = useCallback(
    (entryIndex: number) => {
      if (rows.current === null) return entryIndex;
      const key = newestFirstOf(entries)[entryIndex]?.key;
      return key === undefined ? -1 : rows.current.findIndex((row) => row.key === key);
    },
    [entries],
  );
  const index = target === null ? -1 : targetIndexOf(entries, target);
  const clearJump = useCallback(() => {
    if (retry.current !== null) clearTimeout(retry.current);
    retry.current = null;
    attempts.current = 0;
  }, []);
  useEffect(() => {
    if (target === null || handled.current === target || index < 0) return;
    clearJump();
    retry.current = setTimeout(() => {
      if (list.current === null) return;
      const rowIndex = rowIndexOf(index);
      if (rowIndex < 0) return;
      handled.current = target;
      list.current.scrollToIndex({ animated: false, index: rowIndex, viewPosition: 0.5 });
    }, 100);
    return clearJump;
  }, [target, index, clearJump, rowIndexOf]);
  useEffect(() => clearJump, [clearJump]);
  return {
    follow: () => {
      clearJump();
      list.current?.scrollToOffset({ animated: false, offset: 0 });
    },
    /** `drawnRows` are the newest-first rows the list is given in place of the entries, when it merges others in. */
    listPropsOf: <Row extends { readonly key: string }>(footer: ReactElement, drawnRows?: ReadonlyArray<Row>) => {
      rows.current = drawnRows ?? null;
      return {
        data: (drawnRows ?? newestFirstOf(entries)) as ReadonlyArray<Row>,
        inverted: true,
        // An inverted list draws its header below the newest entry.
        ListHeaderComponent: footer,
        onScrollToIndexFailed: (info: { index: number; averageItemLength: number }) => {
          if (attempts.current >= 3 || list.current === null) return;
          attempts.current += 1;
          list.current.scrollToOffset({ animated: false, offset: info.averageItemLength * info.index });
          retry.current = setTimeout(
            () => list.current?.scrollToIndex({ animated: false, index: info.index, viewPosition: 0.5 }),
            100,
          );
        },
        ref: list as unknown as RefObject<FlatList<Row>>,
      };
    },
    reveal: (entryIndex: number | null) => {
      clearJump();
      if (entryIndex === null) return;
      const rowIndex = rowIndexOf(entryIndex);
      if (rowIndex >= 0) list.current?.scrollToIndex({ animated: false, index: rowIndex, viewPosition: 0.5 });
    },
    /** Scrolls to a row of the drawn list by its index there. */
    revealRow: (rowIndex: number) => {
      clearJump();
      list.current?.scrollToIndex({ animated: false, index: rowIndex, viewPosition: 0.5 });
    },
  };
}
