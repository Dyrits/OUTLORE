import { act, createElement } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { useListRequest } from "../../src/shell/useListRequest";
import { createStandInRoot, type StandInRoot } from "../fixtures/standInRoot";

const roots: StandInRoot[] = [];
afterEach(() => {
  for (const root of roots.splice(0)) root.unmount();
});

type Host = { readonly drawn: ReadonlyArray<string> };

type Draw = ReturnType<typeof useListRequest>;

// A component that draws nothing, which hands each render's request to the test.
function RequestProbe({ drawn, onDraw }: Host & { onDraw: (draw: Draw) => void }) {
  onDraw(useListRequest(drawn));
  return null;
}

const mountRequests = (initial: Host) => {
  const root = createStandInRoot();
  roots.push(root);
  const draws: Draw[] = [];
  const onDraw = (draw: Draw) => {
    draws.push(draw);
  };
  const render = (host: Host) => root.render(createElement(RequestProbe, { ...host, onDraw }));
  render(initial);
  const latest = (): Draw => {
    const draw = draws.at(-1);
    if (draw === undefined) throw new Error("Expected a mounted request");
    return draw;
  };
  // The panes asked for in any render, so a test sees what a pane was handed before it was let go.
  const handed = () => draws.flatMap((draw) => (draw.listRequest === null ? [] : [draw.listRequest.id]));
  return { handed, latest, render, root };
};

describe("asking a pane for its list", () => {
  it("holds the request until the pane is drawn", () => {
    const host = mountRequests({ drawn: [] });
    act(() => host.latest().openList("channel"));
    expect(host.latest().listRequest).toEqual({ id: "channel" });
  });

  it("hands the request to the drawn pane once, and not again to a later drawing of it", () => {
    const host = mountRequests({ drawn: [] });
    act(() => host.latest().openList("channel"));
    host.render({ drawn: ["channel"] });
    expect(host.latest().listRequest).toBeNull();
    host.render({ drawn: [] });
    host.render({ drawn: ["channel"] });
    expect(host.latest().listRequest).toBeNull();
  });

  it("hands each new request to a pane already on screen", () => {
    const host = mountRequests({ drawn: ["channel"] });
    act(() => host.latest().openList("channel"));
    act(() => host.latest().openList("channel"));
    expect(host.handed()).toEqual(["channel", "channel"]);
    expect(host.latest().listRequest).toBeNull();
  });
});
