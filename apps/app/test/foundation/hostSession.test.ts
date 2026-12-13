import { HostId, type KnownHost } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import { followHostDirectory, followLinkState, holdLink } from "../../src/foundation/hostSession";
import type { HostLink } from "../../src/foundation/hostStatus";
import { waitUntilSettled } from "../fixtures/async";

const linkTo = (name: string, closed: string[]) => ({ close: () => closed.push(name), name });
const later = <Value>() => {
  let answer: (value: Value) => void = () => {};
  let refuse: (reason: unknown) => void = () => {};
  const promise = new Promise<Value>((resolve, reject) => {
    answer = resolve;
    refuse = reject;
  });
  return { answer, promise, refuse };
};

describe("holding a host link", () => {
  it("publishes the link once open, then closes and withdraws it when given up", async () => {
    const closed: string[] = [];
    const seen: Array<string | null> = [];
    const connecting = later<ReturnType<typeof linkTo>>();
    const giveUp = holdLink(
      () => connecting.promise,
      (link) => seen.push(link?.name ?? null),
      () => {},
    );
    connecting.answer(linkTo("desk", closed));
    await waitUntilSettled();
    giveUp();
    giveUp();
    expect(seen).toEqual(["desk", null, null]);
    expect(closed).toEqual(["desk"]);
  });

  it("closes a link unseen when it opens after being given up", async () => {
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
    await waitUntilSettled();
    expect(seen).toEqual([null]);
    expect(closed).toEqual(["slow"]);
  });

  it("reports a refusal only while the link is wanted, including non-Error rejections", async () => {
    const failures: string[] = [];
    const wanted = later<ReturnType<typeof linkTo>>();
    const wantedString = later<ReturnType<typeof linkTo>>();
    const unwanted = later<ReturnType<typeof linkTo>>();
    holdLink(
      () => wanted.promise,
      () => {},
      (message) => failures.push(message),
    );
    holdLink(
      () => wantedString.promise,
      () => {},
      (message) => failures.push(message),
    );
    holdLink(
      () => unwanted.promise,
      () => {},
      (message) => failures.push(message),
    )();
    wanted.refuse(new Error("refused"));
    wantedString.refuse("offline");
    unwanted.refuse(new Error("stale"));
    await waitUntilSettled();
    expect(failures).toEqual(["refused", "offline"]);
  });
});

describe("following the local host directory", () => {
  it("reads the paired hosts and computer name immediately and on each change", async () => {
    let nameChanged = () => {};
    let hostsChanged = () => {};
    let name = "Desk";
    const seen: string[] = [];
    const host: KnownHost = { id: HostId.make("h1"), lastSeenAt: null, name: "Loft", pairedAt: 0 };
    const stop = followHostDirectory(
      {
        readHosts: () => Promise.resolve([host]),
        readName: () => Promise.resolve(name),
        subscribeHosts: (listener) => {
          hostsChanged = listener;
          return () => {};
        },
        subscribeName: (listener) => {
          nameChanged = listener;
          return () => {};
        },
      },
      { hosts: (hosts) => seen.push(`${hosts.length} host`), name: (next) => seen.push(next) },
    );
    await waitUntilSettled();
    name = "Study";
    nameChanged();
    await waitUntilSettled();
    hostsChanged();
    await waitUntilSettled();
    stop();
    expect(seen).toEqual(["1 host", "Desk", "Study", "1 host"]);
  });

  it("unsubscribes both directory listeners when stopped", () => {
    const stopped: string[] = [];
    const stop = followHostDirectory(
      {
        readHosts: () => Promise.resolve([]),
        readName: () => Promise.resolve("Desk"),
        subscribeHosts: () => () => stopped.push("hosts"),
        subscribeName: () => () => stopped.push("name"),
      },
      { hosts: () => {}, name: () => {} },
    );
    stop();
    expect(stopped).toEqual(["hosts", "name"]);
  });

  it("ignores in-flight directory answers that arrive after stopping or after a newer read", async () => {
    const firstHosts = later<readonly KnownHost[]>();
    const secondHosts = later<readonly KnownHost[]>();
    const pendingName = later<string>();
    let hostsChanged = () => {};
    let hostsCall = 0;
    const seen: string[] = [];
    const host: KnownHost = { id: HostId.make("h1"), lastSeenAt: null, name: "Loft", pairedAt: 0 };
    const stop = followHostDirectory(
      {
        readHosts: () => (++hostsCall === 1 ? firstHosts.promise : secondHosts.promise),
        readName: () => pendingName.promise,
        subscribeHosts: (listener) => {
          hostsChanged = listener;
          return () => {};
        },
        subscribeName: () => () => {},
      },
      { hosts: (hosts) => seen.push(`${hosts.length} hosts`), name: (next) => seen.push(next) },
    );
    hostsChanged();
    secondHosts.answer([host]);
    await waitUntilSettled();
    firstHosts.answer([]);
    await waitUntilSettled();
    stop();
    pendingName.answer("Late");
    await waitUntilSettled();
    expect(seen).toEqual(["1 hosts"]);
  });
});

describe("following a link's failure state", () => {
  it("publishes the link's failure state now and whenever it changes", () => {
    let changed = () => {};
    const seen: Array<string | null> = [];
    const client: {
      failure: HostLink["failure"];
      hasConnected: boolean;
      hasGivenUp: boolean;
      hasReleaseMismatch: boolean;
      isPairingNeeded: boolean;
      readonly subscribeFailure: (listener: () => void) => () => void;
    } = {
      failure: null,
      hasConnected: false,
      hasGivenUp: false,
      hasReleaseMismatch: false,
      isPairingNeeded: false,
      subscribeFailure: (listener) => {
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
