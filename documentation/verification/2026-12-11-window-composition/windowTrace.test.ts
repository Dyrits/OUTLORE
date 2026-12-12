// Proof only: reproduce.sh copies this into apps/app/test/shell and runs it on the starting commit and on the end state.
// It writes down everything the window draws, so that the two can be compared line by line.
import { writeFileSync } from "node:fs";
import { act } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { it } from "vitest";
import { lastProps, mountLog, probeMode, standingScreens } from "../fixtures/screenProbes";
import { createStandInRoot } from "../fixtures/standInRoot";
import { locations, quest } from "../fixtures/windowLocations";
import { screenOf } from "./windowScreenHarness";

const names = Object.keys(locations).sort();
const target = (messageId: string) => ({ messageId, questionId: null, threadId: null, waitingAt: null });
const lines: string[] = [];

it("writes the trace of the window's screens", () => {
  for (const isWide of [true, false]) {
    const width = isWide ? "wide" : "narrow";
    probeMode.isStatic = true;
    for (const name of names) lines.push(`${width} static ${name}: ${renderToStaticMarkup(screenOf(name, isWide))}`);
    probeMode.isStatic = false;
    // Every ordered pair of locations, in one mounted window: what mounts, unmounts and stands after each.
    const root = createStandInRoot();
    for (const from of names)
      for (const to of names)
        for (const name of [from, to]) {
          mountLog.length = 0;
          root.render(screenOf(name, isWide));
          lines.push(`${width} walk ${name}: [${mountLog.join(" ")}] ${standingScreens().join(" | ")}`);
        }
    root.unmount();
    // Every jump from the Inbox, followed by every pair of locations and then the quest and the channel again.
    for (const kind of ["onOpenMission", "onOpenChannel"] as const)
      for (const first of names)
        for (const second of names) {
          const jumped = createStandInRoot();
          jumped.render(screenOf("inbox", isWide));
          const press = lastProps.get("Inbox")?.[kind];
          if (typeof press !== "function") throw new Error(`The Inbox has no ${kind}`);
          act(() =>
            kind === "onOpenMission" ? press(quest, target("m1")) : press({ id: "a", name: "A" }, target("m1")),
          );
          for (const name of [first, second, "quest", "channel"]) {
            jumped.render(screenOf(name, isWide));
            const shown = standingScreens().filter((screen) => screen.includes('"m1"'));
            lines.push(`${width} jump ${kind} ${first} ${second} ${name}: ${shown.join(" | ")}`);
          }
          jumped.unmount();
        }
  }
  writeFileSync(process.env.TRACE_OUT ?? "window-trace.txt", `${lines.join("\n")}\n`);
}, 600_000);
