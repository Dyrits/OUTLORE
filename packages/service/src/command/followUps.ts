import type { Topic } from "@outlore/contracts";

/** What a command leaves to do once its storage work has committed. */
export type FollowUps = {
  /** Whether state the owner sees changed, so open screens refetch. */
  readonly isChanged: boolean;
  /** Deleted quests whose service-owned scratch folder can now be removed. */
  readonly missionsToRemoveScratch: ReadonlyArray<string>;
  /** Missions whose waiting threads may now run, a running slot having freed. */
  readonly missionsToWake: ReadonlyArray<string>;
  /** Whether a connector's switch changed in a way that may take a tool from a thread: calls underway are stopped. */
  readonly shouldStopConnectorCalls: boolean;
  /** Threads with messages to deliver. */
  readonly threadsToWake: ReadonlyArray<string>;
  /** Threads whose pending owner questions must be withdrawn before any wake. */
  readonly threadsToWithdraw: ReadonlyArray<string>;
  /** What a change touched, when only some topics (idle traffic): screens refetch only the reads that depend on them; null when it may have touched anything. */
  readonly topics: ReadonlyArray<Topic> | null;
  /** Threads whose turns the operation invalidated and that must now end. */
  readonly turnsToCancel: ReadonlyArray<string>;
};

/** A domain operation's value with its follow-ups. */
export type WithFollowUps<A> = {
  readonly followUps: FollowUps;
  readonly value: A;
};

/** The follow-ups of an operation that changed nothing the owner sees and leaves nothing to do. */
export const noFollowUps: FollowUps = {
  isChanged: false,
  missionsToRemoveScratch: [],
  missionsToWake: [],
  shouldStopConnectorCalls: false,
  threadsToWake: [],
  threadsToWithdraw: [],
  topics: null,
  turnsToCancel: [],
};

/** The follow-ups with these threads also woken, each once; the ones given here are woken first. */
export const withWakes = (followUps: FollowUps, threadsToWake: Iterable<string>): FollowUps => ({
  ...followUps,
  threadsToWake: [...new Set([...threadsToWake, ...followUps.threadsToWake])],
});

type FurtherFollowUps = Partial<Omit<FollowUps, "isChanged">>;

/** A value whose operation changed what the owner sees, with any further follow-ups. */
export const changed = <A>(value: A, further: FurtherFollowUps = {}): WithFollowUps<A> => ({
  followUps: { ...noFollowUps, ...further, isChanged: true },
  value,
});

/** A value whose operation changed nothing the owner sees, with any further follow-ups. */
export const unchanged = <A>(value: A, further: FurtherFollowUps = {}): WithFollowUps<A> => ({
  followUps: { ...noFollowUps, ...further, isChanged: false },
  value,
});

/** `changed`, carrying what the nested operations left to do ahead of the operation's own follow-ups, each once. */
// A caller that picked the lists to pass on would drop a new one. Topics are not carried: the caller changed something too.
export const changedWith = <A>(
  value: A,
  nested: ReadonlyArray<WithFollowUps<unknown>>,
  further: FurtherFollowUps = {},
): WithFollowUps<A> => {
  const parts = [...nested.map((done) => done.followUps), { ...noFollowUps, ...further }];
  const mergeLists = (listOf: (part: FollowUps) => ReadonlyArray<string>) => [...new Set(parts.flatMap(listOf))];
  const combined = {
    missionsToRemoveScratch: mergeLists((part) => part.missionsToRemoveScratch),
    missionsToWake: mergeLists((part) => part.missionsToWake),
    shouldStopConnectorCalls: parts.some((part) => part.shouldStopConnectorCalls),
    threadsToWake: mergeLists((part) => part.threadsToWake),
    threadsToWithdraw: mergeLists((part) => part.threadsToWithdraw),
    topics: further.topics ?? null,
    turnsToCancel: mergeLists((part) => part.turnsToCancel),
  } satisfies Omit<FollowUps, "isChanged">;
  return changed(value, combined);
};
