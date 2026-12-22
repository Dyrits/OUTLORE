---
status: proposed
---

# A channel draws requests from their records, keeps a quest's words the quest's, and forwards the owner's words as the owner's

Drafted 2026-12-04 for the 0.3.1-Experimental revision of [Realm workspaces](../capabilities/realm-workspaces/specifications.md) (CHG-0942 to CHG-0948), to be built with batch 3 of the [blueprint](../capabilities/realm-workspaces/blueprint.md).

An Outpost's channel becomes the main conversation, so three kinds of content from quests reach it, each with its own rule about who wrote it and what it can do.

- **Requests are not messages.**
  An approval, question, budget hold or failure of a quest or errand is shown in the channel by reading its record, with the same component and the same answer request as in the quest.
  Nothing is copied into the conversation, so one answer settles both, a withdrawn question stays as its record says, and no message text can produce a card.
- **A quest's answer is a message of the quest.**
  Outlore copies the quest's last reply into the channel as a message sent by the quest's top thread, kept to the conversation, so it wakes nobody and never counts as the owner's or as the channel Companion's.
  The Companion reads it in its next turn as quoted text under the quest's name, cut to a limit.
- **A forwarded message is the owner's.**
  The channel's Companion chooses only the quest; the service copies the owner's own text and files, and the quest receives them as an owner message, with the authority owner messages carry, marked with the channel it came from.
  The Companion cannot add or change a word.
  There is no confirmation and no undo (the owner, CHG-0948), so the service limits the targets instead: quests of the same channel that are not ended, and one forward per message.

Considered: approval cards posted as messages (rejected: two copies drift apart, and agent text could imitate them); the quest's answer stored as the channel Companion's own reply (rejected: text a quest read from a page or a file would gain the standing of the Companion's own words, beside the Companion's tools that change settings); forwarding as a thread message (rejected: the quest would not treat it as the owner's, which the owner asked for).
Hard to reverse because the forward grants authority on a model's choice of target, and the stored conversations carry these distinctions.

## Amended 2026-12-21 (CHG-1038)

The owner asked for the channel to hear back without writing first, so a quest's answer now wakes the channel's Companion, and a quest or errand that fails for good tells the thread above.
The words stay the quest's: they arrive quoted, and they are still no owner text.
Because a quest's words can now start a turn with the owner away, a turn holding none of the owner's words opens no quest by itself; it asks with a card.

