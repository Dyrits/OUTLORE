// The split panes' record as their store wrote it, which task 13 of the Realm workspaces carries over at start: a
// version, and each host's quests with the times of their layouts.

/**
 * The split panes' saved record for given hosts, each as its quests with their layouts. It is built from lists, so
 * the stored order is the one given and not an object literal's sorted one.
 */
export const createSplitPaneLayoutsText = (
  hosts: ReadonlyArray<readonly [string, ReadonlyArray<readonly [string, unknown]>]>,
): string =>
  JSON.stringify({
    hosts: Object.fromEntries(hosts.map(([hostKey, quests]) => [hostKey, Object.fromEntries(quests)])),
    version: 1,
  });
