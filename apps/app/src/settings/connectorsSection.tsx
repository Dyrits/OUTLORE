import type { Settings, SettingsChange } from "@outlore/contracts";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import type { ServiceClient } from "../foundation/client";
import { useStyles } from "../foundation/styles";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { BorderlandsConnectorsCard } from "./borderlandsConnectorsCard";
import { CodeModeCard } from "./codeModeCard";
import { ConnectorPanel } from "./connectorPanel";
import { ConnectorTiles } from "./connectorTiles";
import { SettingsCard } from "./settingsParts";
import { VaultCard } from "./vaultCard";

/** The pages that are not a connector's. */
type OtherPage = "vault" | "borderlands";

const otherPages = [
  {
    id: "vault",
    summary: "Where connector keys are kept, encrypted and hidden from agents",
    title: "The Vault",
  },
  { id: "borderlands", summary: "Which connectors a Borderlands quest starts with", title: "Borderlands" },
] as const satisfies ReadonlyArray<{ id: OtherPage; summary: string; title: string }>;

/**
 * The Workshop's Connectors section: the catalog as tiles, then The Vault, the Borderlands' choices and Code Mode. A
 * tile, the Vault and the Borderlands each open their own page in the section's place.
 */
export function ConnectorsSection({
  client,
  onPage,
  onSave,
  settings,
}: {
  client: ServiceClient;
  /** Told when another page takes the section's place, so that it is read from its top. */
  onPage: () => void;
  onSave: (change: SettingsChange) => void;
  settings: Settings;
}) {
  const styles = useStyles();
  const { data, error, refresh } = useServiceQuery(client, { _tag: "ListConnectors" });
  const [open, setOpen] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const show = (page: string | null) => {
    setOpen(page);
    onPage();
  };
  const card = data?.find((each) => each.id === open);
  if (open !== null) {
    return (
      <View style={{ gap: 14 }}>
        <Pressable accessibilityRole="button" onPress={() => show(null)}>
          <Text style={styles.link}>← All connectors</Text>
        </Pressable>
        {card !== undefined && (
          <ConnectorPanel
            card={card}
            client={client}
            key={card.id}
            onChanged={refresh}
            onOpenVault={() => show("vault" satisfies OtherPage)}
          />
        )}
        {open === "vault" && <VaultCard client={client} />}
        {open === "borderlands" && <BorderlandsConnectorsCard client={client} />}
        {error !== null && <Text style={styles.error}>{error}</Text>}
      </View>
    );
  }
  return (
    <View style={{ gap: 14 }}>
      {data === null ? (
        <Text style={error === null ? styles.muted : styles.error}>{error ?? "Reading…"}</Text>
      ) : (
        <ConnectorTiles cards={data} onOpen={show} onType={setTyped} typed={typed} />
      )}
      {otherPages.map((page) => (
        <SettingsCard key={page.id} onPress={() => show(page.id)} summary={page.summary} title={page.title} />
      ))}
      <CodeModeCard onSave={onSave} settings={settings} />
      {data !== null && error !== null && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}
