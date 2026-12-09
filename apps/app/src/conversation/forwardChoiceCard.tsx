import type { Suggestion } from "@outlore/contracts";
import type { ServiceClient } from "../foundation/client";
import { DestinationRow, MatchRows, SuggestionFrame, useSuggestionAnswer } from "./suggestionParts";

/** Asks the owner which of 2–3 matching quests should receive a forwarded channel message, or to keep it here (Task 35). */
export function ForwardChoiceCard({ client, suggestion }: { client: ServiceClient; suggestion: Suggestion }) {
  const { error, send } = useSuggestionAnswer(client, suggestion);
  return (
    <SuggestionFrame
      error={error}
      heading="Which quest should receive this message?"
      setup={null}
      text={suggestion.text}
    >
      <MatchRows onContinue={(missionId) => send({ _tag: "Continue", missionId })} suggestion={suggestion} />
      <DestinationRow
        detail="Stays in this conversation without forwarding"
        glyph="·"
        onPress={() => send({ _tag: "KeepHere" })}
        title="Keep it here"
      />
    </SuggestionFrame>
  );
}
