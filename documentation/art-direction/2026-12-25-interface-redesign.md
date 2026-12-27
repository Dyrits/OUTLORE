# Interface redesign

The owner asked on 2026-12-25 to keep the core of the app (Realm, Outpost, Quest, Companion and how it works) and to make the interface much better, on every menu and page and on the phone, as the next experimental version. The design choices are the agent's.

Mockups: [Outlore redesign](https://claude.ai/artifact/HbWqR1C1cRpXvM4metrtXV) (desktop and phone, light and dark). The owner approved building the screens as they show them on 2026-12-25.

## Direction

- The conversation is the page. An agent's reply has no card; the owner's message sits in a soft bubble at the right; tool steps fold into one line.
- State reads by shape and color ([the marks](../capabilities/mission-tracking/specifications.md#mission-state)).
- The Companion, its effort and the permissions sit inside the composer.
- Words over icons. The phone has four labelled tabs.
- Calm chrome: hairlines, one rounded main panel beside the sidebar, underline tabs.

Sources: the screenshots in the Paseo and T3 Code READMEs, coverage of the Claude desktop app and the Claude phone app, Linear's interface refresh of 2026-03-12, Apple's guidance on tab bars, and [UI design resources](../research/ui-design-resources-2026-12-01.md).

## Screens and batches

Each batch is one pull request.

| Batch | Content | Mockup boards |
| --- | --- | --- |
| 1. Foundations (CHG-1064) | State marks, corner radii, replies without cards, the owner's bubble, underline tabs | all |
| 2. Look (CHG-1065) | An Outlore theme (cool white, ink blue, Schibsted Grotesk) beside the ten earlier themes | all |
| 3. Conversation (CHG-1066) | The folded steps line names the files touched, the pickers sit inside the composer; reply headers came with batch 1 | Main, Focus |
| 4. Desktop sidebar (CHG-1067) | Named rows for Search, Inbox, Lore, Reserves and Archive; the Tree and Status switch; the thread trail and each quest's age; the Workshop by name. New quest came with its screen in batch 6 (CHG-1072); panel headers and columns move to batch 7 | Main, Focus, MainDark |
| 5. Phone | In two parts: the quest header, its chips and sheets and the approval card (CHG-1069), then the four labelled tabs with their screens (CHG-1070) | every `P` board |
| 6. Finding and starting | Inbox, new quest, search and actions | Inbox, NewQuest, Search |
| 7. Quest and Outpost pages | Panel headers and columns (from batch 4; the headers are CHG-1073), quest details, Companions, quest list, Rituals | Main, Focus, MainDark, QuestDetails, QuestsRituals |
| 8. Workshop | Look and feel, Providers, Connectors, Remote access | the Workshop boards |
| 9. Other pages | Lore, Reserves, Archive, New Outpost, New Realm, pairing | Lore, Reserves, Archive, NewOutpost, NewRealm, PPair |
| 10. Finish | Accessibility audit, screenshots, release notes | all |

The quest header on the phone overlapped its title with six buttons; the first part of batch 5 repaired it (CHG-1069).

## Behavior changes the mockups imply

The owner's approval of the mockups covers the layouts; the theme a Realm starts in was asked apart and is open.

- New Realms, and perhaps existing ones, start in the Outlore theme (today it is chosen by hand).
- The phone's tabs become Inbox, Outposts, Quests and More, always the same four.
- On the phone, errands, quest details and Companions open from chips under the quest's title.
- The Islands sliders (gap, radius, lift) move behind an Adjust control in the Workshop.
