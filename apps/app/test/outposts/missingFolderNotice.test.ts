import { ThreadId } from "@outlore/contracts";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { MissingFolderNotice } from "../../src/outposts/workspaces";
import { connectHeldHost } from "../fixtures/heldHost";
import { mount, pressTwice, shows } from "../fixtures/mountedScreen";

describe("retrying a thread whose folder was gone", () => {
  it("retries once however fast it is pressed, and shows a refusal", async () => {
    const host = await connectHeldHost();
    const page = await mount(
      createElement(MissingFolderNotice, { client: host.client, path: "/code/app", threadId: ThreadId.make("thread") }),
    );
    pressTwice(page, "Retry");
    expect(host.sent()).toEqual(["RetryThread"]);
    await host.refuseAll();
    expect(shows(page, "Not now.")).toBe(true);
  });
});
