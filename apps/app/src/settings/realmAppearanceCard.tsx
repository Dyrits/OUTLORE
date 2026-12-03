import type { Realm, RealmLook, RealmTheme } from "@outlore/contracts";
import { useState } from "react";
import { Text } from "react-native";
import { messageOf, type ServiceClient } from "../foundation/client";
import { useStyles } from "../foundation/styles";
import { useTheme } from "../foundation/theme";
import { useRealms } from "../realms";
import { RealmAppearanceRows, useThemeUndo } from "../realms/appearance";
import { SettingsRule } from "../ui/settingsRule";
import { SettingsCard } from "./settingsParts";

/** The theme and Look of one Realm: the active Realm's change shows at once, another Realm's waits for its switch. */
export function RealmAppearanceCard({ client, realm }: { client: ServiceClient; realm: Realm }) {
  const styles = useStyles();
  const { activeRealmId, updateActiveLook, updateActiveTheme } = useRealms();
  const { look: activeLook, realmTheme: activeTheme } = useTheme();
  const [error, setError] = useState<string | null>(null);
  const isActive = realm.id === activeRealmId;
  // The Realm you are in shows its choices before the host confirms them, as the Look card does.
  const look = isActive ? activeLook : realm.look;
  const theme = isActive ? activeTheme : realm.theme;
  const update = (change: { readonly look?: RealmLook; readonly theme?: RealmTheme }) => {
    setError(null);
    client
      .request({ _tag: "UpdateRealm", realmId: realm.id, ...change })
      .catch((reason) => setError(messageOf(reason)));
  };
  const changeTheme = (theme: RealmTheme) => (isActive ? updateActiveTheme(theme) : update({ theme }));
  const themeUndo = useThemeUndo(realm.id, theme, changeTheme);
  return (
    <SettingsCard
      icon="sliders"
      summary="Its own theme and light, dark, or system Look"
      title={`Look of ${realm.name}`}
    >
      {error !== null && (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      )}
      <RealmAppearanceRows
        canUndo={themeUndo.canUndo}
        look={look}
        onChangeLook={(look) => (isActive ? updateActiveLook(look) : update({ look }))}
        onChangeTheme={themeUndo.changeTheme}
        onUndo={themeUndo.undo}
        theme={theme}
      />
      <SettingsRule />
      <Text style={styles.muted}>
        {isActive
          ? "This is the Realm you are in: every change shows at once."
          : "The change shows when you switch to this Realm."}
      </Text>
    </SettingsCard>
  );
}
