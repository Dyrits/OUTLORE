// Removing a paired host without overriding a choice the owner makes while the removal is pending.

/** What removing a host needs: the removal itself, the selection it may move, and where the remaining hosts go. */
export type HostRemoval<Hosts> = {
  readonly fallbackOf: (remaining: Hosts) => string | null;
  readonly publish: (remaining: Hosts) => void;
  readonly readSelected: () => string | null;
  readonly remove: () => Hosts | Promise<Hosts>;
  readonly removedId: string;
  readonly select: (hostId: string | null) => void;
};

/** Removes a host and moves the selection to the fallback only if that host is still selected then, resolving whether it moved. */
export async function removeAndReselect<Hosts>({
  fallbackOf,
  publish,
  readSelected,
  remove,
  removedId,
  select,
}: HostRemoval<Hosts>): Promise<boolean> {
  const remaining = await remove();
  // Published and reselected in one step, so the window never renders the hosts without the selection that fits them.
  publish(remaining);
  if (readSelected() !== removedId) return false;
  select(fallbackOf(remaining));
  return true;
}
