import { act, createElement, Fragment, type ReactNode, useState } from "react";
import { Pressable, Text } from "react-native";
import { describe, expect, it, vi } from "vitest";
import type { ServiceClient } from "../../src/foundation/client";
import { NewOutpostModal } from "../../src/outposts/newOutpostModal";
import { connectHeldHost } from "../fixtures/heldHost";
import { buttonOf, fieldOf, mount, shows } from "../fixtures/mountedScreen";
import { press, type StandInPage, typeInto } from "../fixtures/standInPage";

// The web's Modal draws nothing outside a browser, so the dialog is drawn in place here.
vi.mock("react-native", async (original) => ({
  ...(await original<typeof import("react-native")>()),
  Modal: ({ children }: { readonly children: ReactNode }) => children,
}));

const reads = { BrowseFolders: { folders: [], parent: null, path: "/code" }, SearchFolders: [] };

const openFrom = async ({ isFolderRequired = false, path = "" } = {}) => {
  const host = await connectHeldHost({ reads });
  const page = await mount(
    createElement(NewOutpostModal, {
      client: host.client,
      initial: { name: "", path },
      isFolderRequired,
      onCancel: () => {},
    }),
  );
  return { host, page };
};

const radios = (page: StandInPage) => page.select((element) => element.getAttribute("role") === "radio");

const chooseSource = (page: StandInPage, title: string) => {
  const radio = radios(page).find((element) => element.textContent.startsWith(title));
  if (radio === undefined) throw new Error(`No source is titled ${title}.`);
  press(radio);
};

const chooseDestination = async (page: StandInPage) => {
  await act(async () => press(buttonOf(page, "Choose destination")));
  await act(async () => press(buttonOf(page, "Use this folder")));
};

/** A control that opens the dialog, and that the test closes the whole flow with. */
function Launcher({ client }: { client: ServiceClient }) {
  const [isOpen, setIsOpen] = useState(false);
  return createElement(
    Fragment,
    null,
    createElement(
      Pressable,
      { accessibilityLabel: isOpen ? "Leave the flow" : "Launch", onPress: () => setIsOpen(!isOpen) },
      createElement(Text, null, "launcher"),
    ),
    isOpen &&
      createElement(NewOutpostModal, {
        client,
        initial: { name: "", path: "" },
        isFolderRequired: false,
        onCancel: () => setIsOpen(false),
      }),
  );
}

describe("the New Outpost dialog", () => {
  it.each([
    ["dyrits/outlore", { _tag: "GitHub", repository: "dyrits/outlore" }],
    ["https://host/dyrits/outlore.git", { _tag: "GitUrl", url: "https://host/dyrits/outlore.git" }],
  ])("clones %s from the one Git field", async (typed, source) => {
    const { host, page } = await openFrom();
    chooseSource(page, "Git repository");
    typeInto(fieldOf(page, "Git URL or GitHub owner/repo"), typed);
    await chooseDestination(page);
    typeInto(fieldOf(page, "Outpost and folder name"), "outlore");
    await act(async () => press(buttonOf(page, "Create Outpost")));
    expect(host.requests()).toEqual([
      expect.objectContaining({ _tag: "CreateRepositoryOutpost", name: "outlore", parent: "/code", source }),
    ]);
  });

  it("makes an Outpost tied to no folder from its name alone", async () => {
    const { host, page } = await openFrom();
    chooseSource(page, "No folder");
    typeInto(fieldOf(page, "Outpost name"), "Errands");
    await act(async () => press(buttonOf(page, "Create Outpost")));
    expect(host.requests()).toEqual([expect.objectContaining({ _tag: "CreateOutpost", name: "errands", path: null })]);
  });

  it("holds its choices while the Outpost is being made", async () => {
    const { page } = await openFrom();
    chooseSource(page, "No folder");
    typeInto(fieldOf(page, "Outpost name"), "Errands");
    await act(async () => press(buttonOf(page, "Create Outpost")));
    expect(radios(page).map((radio) => radio.getAttribute("aria-disabled"))).toEqual(["true", "true", "true", "true"]);
  });

  it("gives the focus back to what opened it when the flow ends from the recovery of an archived Outpost", async () => {
    const archived = {
      archivedAt: 1000,
      loreCount: 0,
      outpost: { id: "workspace-1", name: "errands", path: null },
      questCount: 0,
      quests: [],
      rituals: [],
      snapshot: "snapshot",
      workingCount: 0,
    };
    const host = await connectHeldHost({ results: { CreateOutpost: { _tag: "ArchivedMatch", archived } } });
    const page = await mount(createElement(Launcher, { client: host.client }));
    const launcher = buttonOf(page, "Launch");
    launcher.focus();
    await act(async () => press(launcher));
    chooseSource(page, "No folder");
    typeInto(fieldOf(page, "Outpost name"), "Errands");
    // A browser leaves the focus on a pressed button, which the recovery dialog then finds there.
    buttonOf(page, "Create Outpost").focus();
    await act(async () => press(buttonOf(page, "Create Outpost")));
    await host.confirmAll();
    buttonOf(page, "Start afresh").focus();
    await act(async () => press(launcher));
    expect(page.focused() === launcher).toBe(true);
  });

  it("asks only for a name when the folder is already chosen", async () => {
    const { host, page } = await openFrom({ isFolderRequired: true, path: "/code/storefront" });
    expect(radios(page)).toHaveLength(0);
    expect(shows(page, "/code/storefront")).toBe(true);
    await act(async () => press(buttonOf(page, "Create Outpost")));
    expect(host.requests()).toEqual([
      expect.objectContaining({ _tag: "CreateOutpost", name: "storefront", path: "/code/storefront" }),
    ]);
  });
});
