import { useRef } from "react";
import type { ServiceClient } from "../foundation/client";
import type { Navigation } from "./appScreen";
import type { InboxOpeners } from "./inboxRules";
import { type InboxFilterMemory, PhoneInbox } from "./phoneInbox";
import { PhoneMore } from "./phoneMore";
import { PhoneOutposts } from "./phoneOutposts";
import { PhoneQuests, type QuestListMemory } from "./phoneQuests";

/** The screens the phone's four tabs open on, whose lists keep their filter, grouping and search while the app runs. */
export function usePhoneTabScreens(client: ServiceClient, navigation: Navigation, inboxOpeners: InboxOpeners) {
  const inboxMemory: InboxFilterMemory = useRef("all");
  const questMemory: QuestListMemory = useRef({ grouping: "status", search: "" });
  return {
    inbox: <PhoneInbox client={client} memory={inboxMemory} {...inboxOpeners} />,
    more: (
      <PhoneMore
        onOpen={navigation.goTo}
        onOpenComputer={() => {
          navigation.goTo("Settings");
          navigation.setSettingsSection("remote");
        }}
      />
    ),
    outposts: <PhoneOutposts client={client} onOpenChannel={(listing) => navigation.openChannel(listing)} />,
    quests: (
      <PhoneQuests
        client={client}
        memory={questMemory}
        onOpen={(missionId) => navigation.openMission(missionId, "quests")}
      />
    ),
  };
}
