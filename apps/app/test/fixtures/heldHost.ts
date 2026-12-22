import type { Request } from "@outlore/contracts";
import type { OpenTransport, TransportHandlers } from "@outlore/controller";
import { act } from "react";
import { ServiceClient } from "../../src/foundation/client";
import { flush } from "./fakeRealmHost";

const noop = () => {};

/**
 * A host that answers the reads it is given and keeps every other request until the test answers it: a result for each
 * request it accepts, or one refusal for all of them.
 */
export const connectHeldHost = async ({
  reads = {},
  results = {},
}: {
  reads?: Partial<Record<Request["_tag"], unknown>>;
  results?: Partial<Record<Request["_tag"], unknown>>;
} = {}) => {
  let handlers: TransportHandlers | null = null;
  const writes: Array<{ readonly id: string; readonly request: Request }> = [];
  const open: OpenTransport = (next) => {
    handlers = next;
    queueMicrotask(next.onOpen);
    return {
      close: noop,
      isOpen: true,
      send: (raw) => {
        const frame = JSON.parse(raw) as { readonly id: string; readonly request: Request };
        const value = reads[frame.request._tag];
        if (value === undefined) writes.push(frame);
        else queueMicrotask(() => handlers?.onText(JSON.stringify({ _tag: "Success", id: frame.id, value })));
      },
    };
  };
  const client = await ServiceClient.connectThrough(open, "held-host");
  /** Accepts the writes sent so far, or only the first `count` of them. */
  const confirmAll = (count = writes.length) =>
    act(async () => {
      for (const { id, request } of writes.slice(0, count)) {
        handlers?.onText(JSON.stringify({ _tag: "Success", id, value: results[request._tag] ?? null }));
      }
      await flush();
    });
  /** Refuses the writes sent so far, or only the first `count` of them. */
  const refuseAll = (count = writes.length) =>
    act(async () => {
      for (const { id } of writes.slice(0, count)) {
        const error = { kind: "InvalidInput", message: "Not now." };
        handlers?.onText(JSON.stringify({ _tag: "Failure", error, id }));
      }
      await flush();
    });
  return { client, confirmAll, refuseAll, sent: () => writes.map((write) => write.request._tag) };
};
