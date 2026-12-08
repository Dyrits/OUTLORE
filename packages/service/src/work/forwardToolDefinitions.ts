import { Schema } from "effect";
import { toolRefusal } from "../core/index.ts";
import { definitionOf, optionalWhole } from "./toolDefinition.ts";

// The channel-only tool that forwards the owner's own message verbatim to a quest (ADR 0033, Batch 3b).

/** Channel forwarding tool definitions, spread into `threadTools`. */
export const forwardToolDefinitions = {
  forward_message: definitionOf({
    description:
      "Only an Outpost or Borderlands channel uses it. Forward the owner's own message from this turn verbatim (text and files unchanged) to an existing unfinished quest of this channel. Give one quest id when it clearly fits, or 2 to 3 quest ids to ask the owner which one. Never pass text of your own.",
    invalid: toolRefusal("Invalid arguments: give quests (1 to 3 quest ids); message is an optional 1-based number."),
    isUnasked: true,
    schema: Schema.Struct({
      message: optionalWhole("1-based index among the owner's messages in this turn; omit for the latest."),
      quests: Schema.Array(Schema.String).annotate({
        description: "One quest id to forward immediately, or 2 to 3 quest ids to ask the owner which one.",
      }),
    }),
  }),
};
