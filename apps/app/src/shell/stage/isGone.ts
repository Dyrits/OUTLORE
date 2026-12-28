import type { ErrorKind } from "@outlore/contracts";

/**
 * Whether an open quest or errand no longer exists, from the kind of failure its read answered with: the service refuses
 * a read of what is gone as NotFound, whatever words it gives.
 */
export const isGone = (errorKind: ErrorKind | null): boolean => errorKind === "NotFound";
