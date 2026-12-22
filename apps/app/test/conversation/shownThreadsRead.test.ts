import { ThreadId } from "@outlore/contracts";
import { createElement, type FunctionComponent, type ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { useShownThreadsRead } from "../../src/conversation/useShownThreadsRead";
import type { ServiceClient } from "../../src/foundation/client";
import { ShownScope } from "../../src/shell/shownScope";
import { createStandInRoot } from "../fixtures/standInRoot";

// A surface kept mounted out of sight, under a parked layer or in a column that is away, reads nothing (CHG-0569).

const thread = ThreadId.make("gm-thread-a");

const recording = () => {
  const read: Array<string> = [];
  const client = {
    request: async (request: { _tag: string; threadId: string }) => {
      if (request._tag === "MarkThreadRead") read.push(request.threadId);
    },
  } as unknown as ServiceClient;
  return { client, read };
};

function Surface({ client }: { client: ServiceClient }) {
  useShownThreadsRead(client, [thread], true);
  return null;
}

type ScopeProps = { children?: ReactNode; isShown: boolean };

const scope = (isShown: boolean, child: ReactNode) =>
  createElement(ShownScope as FunctionComponent<ScopeProps>, { isShown }, child);

const under = (client: ServiceClient, outer: boolean, inner: boolean) =>
  scope(outer, scope(inner, createElement(Surface, { client })));

describe("reading a conversation kept mounted", () => {
  it("reads it only while the surface and everything around it is on screen", () => {
    for (const [outer, inner] of [
      [false, true],
      [true, false],
      [false, false],
    ] as const) {
      const { client, read } = recording();
      const root = createStandInRoot();
      root.render(under(client, outer, inner));
      expect(read).toEqual([]);
      root.unmount();
    }
  });

  it("reads it as it comes back into view", () => {
    const { client, read } = recording();
    const root = createStandInRoot();
    root.render(under(client, true, false));
    expect(read).toEqual([]);
    root.render(under(client, true, true));
    expect(read).toEqual([thread]);
    root.unmount();
  });
});
