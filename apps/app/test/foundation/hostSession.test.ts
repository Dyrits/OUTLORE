import { HostId, type KnownHost } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import { followHostDirectory, followLinkState, holdLink } from "../../src/foundation/hostSession";
import { settled } from "../fixtures/fakeShell";

const linkTo = (name: string, closed: string[]) => ({ close: () => closed.push(name), name });
const later = <Value>() => {
  let answer: (value: Value) => void = () => {};
  let refuse: (error: Error) => void = () => {};
  const promise = new Promise<Value>((resolve, reject) => {
    answer = resolve;
    refuse = reject;
  });
  return { answer, promise, refuse };
};

describe("a link while it is wanted", () => {
  it("is published once open, then closed and withdrawn when given up", async () => {
    const closed: string[] = [];
    const seen: Array<string | null> = [];
    const connecting = later<ReturnType<typeof linkTo>>();
    const giveUp = holdLink(
      () => connecting.promise,
      (link) => seen.push(link?.name ?? null),
      () => {},
    );
    connecting.answer(linkTo("desk", closed));
    await settled();
    giveUp();
    expect(seen).toEqual(["desk", null]);
    expect(closed).toEqual(["desk"]);
  });

  it("is closed unseen when it opens after it was given up", async () => {
    const closed: string[] = [];
    const seen: Array<string | null> = [];
    const connecting = later<ReturnType<typeof linkTo>>();
    const giveUp = holdLink(
      () => connecting.promise,
      (link) => seen.push(link?.name ?? null),
      () => {},
    );
    giveUp();
    connecting.answer(linkTo("slow", closed));
    await settled();
    expect(seen).toEqual([null]);
    expect(closed).toEqual(["slow"]);
  });

  it("reports a refusal only while it is wanted", async () => {
    const failures: string[] = [];
    const wanted = later<ReturnType<typeof linkTo>>();
    const unwanted = later<ReturnType<typeof linkTo>>();
    holdLink(
      () => wanted.promise,
      () => {},
      (message) => failures.push(message),
    );
    holdLink(
      () => unwanted.promise,
      () => {},
      (message) => failures.push(message),
    )();
    wanted.refuse(new Error("refused"));
    unwanted.refuse(new Error("stale"));
    await settled();
    expect(failures).toEqual(["refused"]);
  });
});

describe("the hosts the local service knows", () => {
  it("are read at once, again on each change, and both listeners are let go when left", async () => {
    let changed = () => {};
    let hostsChanged = () => {};
    let name = "Desk";
    const stopped: string[] = [];
    const seen: string[] = [];
    const host: KnownHost = { id: HostId.make("h1"), lastSeenAt: null, name: "Loft", pairedAt: 0 };
    const stop = followHostDirectory(
      {
        readHosts: () => Promise.resolve([host]),
        readName: () => Promise.resolve(name),
        subscribeHosts: (listener) => {
          hostsChanged = listener;
          return () => stopped.push("hosts");
        },
        subscribeName: (listener) => {
          changed = listener;
          return () => stopped.push("name");
        },
      },
      { hosts: (hosts) => seen.push(`${hosts.length} host`), name: (next) => seen.push(next) },
    );
    await settled();
    name = "Study";
    changed();
    await settled();
    hostsChanged();
    await settled();
    stop();
    expect(seen).toEqual(["1 host", "Desk", "Study", "1 host"]);
    expect(stopped).toEqual(["hosts", "name"]);
  });
});

describe("why a link is down", () => {
  it("is told now and whenever it changes", () => {
    let changed = () => {};
    const seen: Array<string | null> = [];
    const client = {
      failure: null as string | null,
      hasConnected: false,
      hasGivenUp: false,
      hasReleaseMismatch: false,
      isPairingNeeded: false,
      subscribeFailure: (listener: () => void) => {
        changed = listener;
        return () => {};
      },
    };
    followLinkState(client, (link) => seen.push(link.failure));
    client.failure = "offline";
    changed();
    expect(seen).toEqual([null, "offline"]);
  });
});
