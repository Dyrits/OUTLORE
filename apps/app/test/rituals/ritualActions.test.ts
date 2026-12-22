import { RitualId } from "@outlore/contracts";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { DeleteRitualButton } from "../../src/rituals/ritualCard";
import { deleteRitualConfirm } from "../../src/rituals/ritualRow";
import { connectHeldHost } from "../fixtures/heldHost";
import { buttonOf, mount } from "../fixtures/mountedScreen";
import { press } from "../fixtures/standInPage";

// A Ritual is deleted once however fast the confirmation is pressed again, and a refusal reaches its list.

describe("deleting a Ritual", () => {
  it("deletes once and reports a refusal", async () => {
    const host = await connectHeldHost();
    const errors: Array<string | null> = [];
    const page = await mount(
      createElement(DeleteRitualButton, {
        client: host.client,
        onError: (message) => errors.push(message),
        ritualId: RitualId.make("ritual"),
        title: "Sweep",
      }),
    );
    press(buttonOf(page, "Delete Sweep"));
    const confirm = buttonOf(page, deleteRitualConfirm);
    press(confirm);
    press(confirm);
    expect(host.sent()).toEqual(["DeleteRitual"]);
    await host.refuseAll();
    expect(errors).toEqual(["Not now."]);
  });
});
