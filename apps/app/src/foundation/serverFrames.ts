import { draftAfter, PhoneCall, type ServerFrame, type TerminalData, type TerminalExit } from "@outlore/contracts";
import { Schema } from "effect";
import type { RequestSharing } from "./requestSharing";

const isPhoneCall = Schema.is(PhoneCall);

/**
 * What one connection is told besides the answers to its requests: the changes, the replies being written, the open
 * shells and the tool calls for this phone, each handed to its listeners.
 */
export class ServerFrames {
  /** The reply each thread is writing, as far as this connection has been told: appended frames continue it. */
  private readonly drafts = new Map<string, string>();
  private readonly draftListeners = new Set<(threadId: string, text: string) => void>();
  private readonly terminalListeners = new Set<(frame: TerminalData | TerminalExit) => void>();
  private readonly phoneCallListeners = new Set<(call: PhoneCall) => void>();

  constructor(private readonly sharing: RequestSharing) {}

  /** Hands one frame from the service to whoever waits for it. */
  receive(frame: ServerFrame) {
    if (isPhoneCall(frame)) {
      for (const listener of this.phoneCallListeners) listener(frame);
      return;
    }
    if (frame._tag === "Changed") return this.sharing.notify(frame.topics);
    if (frame._tag === "Draft") {
      // A frame that continues text this connection does not hold is a missed one: the whole text comes again soon.
      const text = draftAfter(this.drafts.get(frame.threadId) ?? "", frame);
      if (text === null) return;
      if (text === "") this.drafts.delete(frame.threadId);
      else this.drafts.set(frame.threadId, text);
      for (const listener of this.draftListeners) listener(frame.threadId, text);
      return;
    }
    if (frame._tag === "TerminalData" || frame._tag === "TerminalExit") {
      for (const listener of this.terminalListeners) listener(frame);
      return;
    }
    // Only a watch session is sent these (realm-workspaces, Batch 5); a full link never asks to watch.
    if (frame._tag === "RealmWatch") return;
    this.sharing.answer(frame);
  }

  /** Ends every reply in progress: what a dropped link was told is not carried over, the next link starts afresh. */
  dropDrafts() {
    for (const threadId of this.drafts.keys()) for (const listener of this.draftListeners) listener(threadId, "");
    this.drafts.clear();
  }

  /** The reply a thread is writing as far as this connection has been told; empty when it writes none. */
  draftOf(threadId: string) {
    return this.drafts.get(threadId) ?? "";
  }

  /** Calls the listener with each thread's reply in progress, whole each time; empty text ends it. */
  subscribeDrafts(listener: (threadId: string, text: string) => void) {
    this.draftListeners.add(listener);
    return () => this.draftListeners.delete(listener);
  }

  /** Calls the listener with each tool call the host sends this phone (phone-control). */
  subscribePhoneCalls(listener: (call: PhoneCall) => void) {
    this.phoneCallListeners.add(listener);
    return () => void this.phoneCallListeners.delete(listener);
  }

  /** Calls the listener with each open shell's output and exit, whichever screen it runs on. */
  subscribeTerminals(listener: (frame: TerminalData | TerminalExit) => void) {
    this.terminalListeners.add(listener);
    return () => this.terminalListeners.delete(listener);
  }
}
