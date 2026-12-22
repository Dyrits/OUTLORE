import { MissionId } from "@outlore/contracts";
import { act, createElement, useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { useChannelBudgets } from "../../src/conversation/useChannelBudgets";
import type { ServiceClient } from "../../src/foundation/client";
import { PageNavigation } from "../../src/foundation/pageNavigation";
import { createStandInRoot, type StandInRoot } from "../fixtures/standInRoot";

const roots: StandInRoot[] = [];

afterEach(() => {
  for (const root of roots.splice(0)) root.unmount();
});

const quest = { missionId: MissionId.make("m-quest"), title: "Budget · Ship release" };

type Seen = {
  budgets: ReturnType<typeof useChannelBudgets> | null;
  isOpen: boolean;
  setIsOpen: (next: boolean) => void;
};

function Probe({ seen }: { seen: Seen }) {
  seen.budgets = useChannelBudgets({} as ServiceClient, MissionId.make("m-chronicler"));
  return null;
}

// A window holding the open flag as its location does, so the phone's Back and leaving the screen can close it.
function Window({ seen }: { seen: Seen }) {
  const [isOpen, setIsOpen] = useState(false);
  Object.assign(seen, { isOpen, setIsOpen });
  const navigation = { isChroniclerBudgetOpen: isOpen, onChroniclerBudget: setIsOpen, onPage: () => {}, page: null };
  return createElement(PageNavigation.Provider, { value: navigation }, createElement(Probe, { seen }));
}

const mountChannel = () => {
  const seen: Seen = { budgets: null, isOpen: false, setIsOpen: () => {} };
  const root = createStandInRoot();
  roots.push(root);
  root.render(createElement(Window, { seen }));
  return {
    back: () => act(() => seen.setIsOpen(false)),
    isOpen: () => seen.isOpen,
    openOwn: () => act(() => seen.budgets?.raiseOwn()),
    raiseRequest: () => act(() => seen.budgets?.raiseRequest(quest)),
    shown: () => (seen.budgets?.screen as { props: { title: string } } | null)?.props.title ?? null,
  };
};

describe("the budget editor over a channel", () => {
  it("marks the window covered for a request card's budget, so the phone's Back closes it", () => {
    const channel = mountChannel();
    channel.raiseRequest();
    expect(channel.isOpen()).toBe(true);
    expect(channel.shown()).toBe("Budget · Ship release");
    channel.back();
    expect(channel.shown()).toBeNull();
  });

  it("shows the channel's own budget after a request's one was closed", () => {
    const channel = mountChannel();
    channel.raiseRequest();
    channel.back();
    channel.openOwn();
    expect(channel.shown()).toBe("Budget · Channel assistant");
  });
});
