import { afterEach, describe, expect, it } from "vitest";
import { readCreationAttempt, resetHeldCreation, sendCreation } from "../../src/realmManagement/heldCreation";

const deferred = () => {
  let resolve = () => {};
  let reject = (_reason: Error) => {};
  const promise = new Promise<void>((accept, refuse) => {
    resolve = accept;
    reject = refuse;
  });
  return { promise, reject, resolve };
};

afterEach(() => resetHeldCreation());

describe("sending a Realm's creation across the dialog's mounts", () => {
  it("stays sending until the host answers, sending nothing else meanwhile", async () => {
    const first = deferred();
    let sends = 0;
    const send = () => {
      sends += 1;
      return first.promise;
    };
    const sent = sendCreation(send);
    resetHeldCreation();
    await sendCreation(send);
    expect(sends).toBe(1);
    expect(readCreationAttempt().isSending).toBe(true);
    first.resolve();
    await sent;
    expect(readCreationAttempt()).toEqual({ failure: null, isSending: false });
  });

  it("keeps the refusal for whichever dialog shows next", async () => {
    await sendCreation(() => Promise.reject(new Error("A Realm of that name already exists.")));
    expect(readCreationAttempt()).toEqual({ failure: "A Realm of that name already exists.", isSending: false });
  });
});
