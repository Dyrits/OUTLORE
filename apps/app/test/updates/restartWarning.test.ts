import { act, createElement, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import type { ServiceClient } from "../../src/foundation/client";
import { ConnectedClientContext } from "../../src/foundation/hostContext";
import type { AppUpdatesBridge } from "../../src/foundation/updateState";
import { RestartWarning } from "../../src/updates/restartWarning";
import { UpdateModal } from "../../src/updates/updateModal";
import { waitUntilSettled } from "../fixtures/async";
import { createStandInPage } from "../fixtures/standInPage";

// The web's Modal draws nothing outside a browser, so the question is drawn in place here.
vi.mock("react-native", async (original) => ({
  ...(await original<typeof import("react-native")>()),
  Modal: ({ children }: { readonly children: ReactNode }) => children,
}));

/** What the warning reads once drawn under a link that answers, or fails, as given; null for no link. */
const warningUnder = async (answer: (() => Promise<unknown>) | null) => {
  const asked: Array<unknown> = [];
  const client =
    answer === null
      ? null
      : ({
          request: (request: unknown) => {
            asked.push(request);
            return answer();
          },
        } as unknown as ServiceClient);
  const page = createStandInPage();
  await act(async () => {
    page.render(
      createElement(
        ConnectedClientContext.Provider,
        { value: client },
        createElement("p", { id: "warning" }, createElement(RestartWarning, { version: "0.4.3" })),
      ),
    );
    await waitUntilSettled();
  });
  const text = page.byId("warning")?.textContent ?? "";
  page.unmount();
  return { asked, text };
};

describe("the warning before Restart and update", () => {
  it("asks the host the window shows how many turns run, and says so", async () => {
    const { asked, text } = await warningUnder(() => Promise.resolve({ runningTurnCount: 2 }));
    expect(asked).toEqual([{ _tag: "ReadHostUpdate" }]);
    expect(text).toContain("2 running turns stop when it quits.");
  });

  it("keeps the plain warning without a link, when the host cannot be asked, or does not say", async () => {
    for (const answer of [null, () => Promise.reject(new Error("gone")), () => Promise.resolve({})]) {
      expect((await warningUnder(answer)).text).toContain("Turns still running stop when it quits.");
    }
  });
});

describe("the desktop's update question", () => {
  it("carries the count of the turns its restart stops", async () => {
    const client = { request: () => Promise.resolve({ runningTurnCount: 3 }) } as unknown as ServiceClient;
    const page = createStandInPage();
    await act(async () => {
      page.render(
        createElement(
          ConnectedClientContext.Provider,
          { value: client },
          createElement(UpdateModal, {
            bridge: { platform: "desktop" } as unknown as AppUpdatesBridge,
            onClose: () => {},
            update: { _tag: "Ready", newerFailure: null, newerNote: null, notes: "", pageUrl: "", version: "0.4.3" },
          }),
        ),
      );
      await waitUntilSettled();
    });
    const text = page
      .select(() => true)
      .map((element) => element.textContent)
      .join(" ");
    page.unmount();
    expect(text).toContain("3 running turns stop when it quits.");
  });
});
