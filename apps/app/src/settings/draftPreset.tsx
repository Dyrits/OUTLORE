import type { Tier } from "@outlore/contracts";
import { Text, View } from "react-native";
import { PresetChainEditor } from "../editors/presetChainEditor";
import { addLockKey } from "../editors/presetSession";
import { useHarnesses } from "../editors/runners";
import type { ServiceClient } from "../foundation/client";
import { useCompanionStyles } from "./companionStyles";
import { lastWorkshopPreset, workshopSession } from "./workshopDraft";

/**
 * A preset not yet made: it is edited in the same chain editor as every preset, kept as a draft, and saved under a name.
 * The tab then shows the new preset.
 */
export function DraftPreset({ client, draft, isSaving }: { client: ServiceClient; draft: Tier; isSaving: boolean }) {
  const companionStyles = useCompanionStyles();
  const { data: harnesses } = useHarnesses(client);
  return (
    <View style={companionStyles.tier}>
      <Text style={companionStyles.note}>
        New preset, not saved yet. Choose its Companions in order, then save it under a name.
      </Text>
      <PresetChainEditor
        client={client}
        harnesses={harnesses}
        isNew={true}
        isSaving={isSaving}
        name="New preset"
        onDiscard={() => workshopSession.select(lastWorkshopPreset())}
        onDraft={(next) => {
          if (next !== null) workshopSession.editAdd(next);
        }}
        onSaveAs={(name, stack) => workshopSession.saveAs(name, stack, addLockKey)}
        stack={draft}
      />
    </View>
  );
}
