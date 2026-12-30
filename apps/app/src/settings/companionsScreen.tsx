import type { SettingsChange } from "@outlore/contracts";
import { useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { useHarnesses } from "../editors/runners";
import { messageOf, type ServiceClient } from "../foundation/client";
import { fontSizes, makeThemedStyles } from "../foundation/theme";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { PageHeading } from "../ui/pageHeading";
import { CompanionsSection } from "./companionsSection";
import { settingsSectionOf } from "./settingsSections";

/** The Companions page, which the wide window's sidebar leads to (CHG-1090). */
export function CompanionsScreen({
  client,
  onPermissions,
}: {
  readonly client: ServiceClient;
  readonly onPermissions: () => void;
}) {
  const local = useLocalStyles();
  const { data: settings, error } = useServiceQuery(client, { _tag: "ReadSettings" });
  const harnesses = useHarnesses(client);
  const [saveError, setSaveError] = useState<string | null>(null);
  const save = (change: SettingsChange) => {
    client.request({ _tag: "ChangeSettings", change }).then(
      () => setSaveError(null),
      (reason) => setSaveError(messageOf(reason)),
    );
  };
  const { label, line } = settingsSectionOf("companions");
  return (
    <ScrollView contentContainerStyle={local.content} style={local.page}>
      <PageHeading line={line} title={label} />
      {error !== null && <Text style={local.error}>{error}</Text>}
      {saveError !== null && <Text style={local.error}>{saveError}</Text>}
      {settings !== null && (
        <View style={local.section}>
          <CompanionsSection
            client={client}
            harnesses={harnesses.data}
            onPermissions={onPermissions}
            onSave={save}
            settings={settings}
          />
        </View>
      )}
    </ScrollView>
  );
}

const useLocalStyles = makeThemedStyles((colors, { fonts }) => ({
  content: { gap: 18, maxWidth: 816, paddingHorizontal: 28, paddingVertical: 20, width: "100%" },
  error: { color: colors.highlight, fontFamily: fonts.sans, fontSize: fontSizes.md },
  page: { backgroundColor: colors.page, flex: 1 },
  section: { gap: 14 },
}));
