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
import { useSentValue } from "./useSentValue";

/** The theme and Look of one Realm: the active Realm's change applies at once, another Realm's waits for its switch. */
export function RealmAppearanceCard({ client, realm }: { client: ServiceClient; realm: Realm }) {
  const styles = useStyles();
  const { activeRealmId, appearanceFailure, updateActiveLook, updateActiveTheme } = useRealms();
  const { look: activeLook, realmTheme: activeTheme } = useTheme();
  const [error, setError] = useState<string | null>(null);
  const isActive = realm.id === activeRealmId;
  const update = (change: { readonly look?: RealmLook; readonly theme?: RealmTheme }) =>
    client.request({ _tag: "UpdateRealm", realmId: realm.id, ...change });
  // Another Realm's editor edits from the theme last sent, as its Undo remembers it, while the host still shows the old.
  const sentTheme = useSentValue(realm.theme, (theme: RealmTheme) => update({ theme }));
  // The Realm you are in shows its choices before the host confirms them, as the Look card does.
  const look = isActive ? activeLook : realm.look;
  const theme = isActive ? activeTheme : sentTheme.value;
  const changeLook = (look: RealmLook) => {
    if (isActive) return updateActiveLook(look);
    setError(null);
    update({ look }).catch((reason) => setError(messageOf(reason)));
  };
  const changeTheme = (theme: RealmTheme) => (isActive ? updateActiveTheme(theme) : sentTheme.save(theme));
  const themeUndo = useThemeUndo(realm.id, theme, changeTheme);
  const failure = error ?? sentTheme.error ?? (isActive ? appearanceFailure : null);
  return (
    <SettingsCard
      icon="sliders"
      summary="Its own theme and light, dark, or system Look"
      title={`Look of ${realm.name}`}
    >
      {failure !== null && (
        <Text accessibilityRole="alert" style={styles.error}>
          {failure}
        </Text>
      )}
      <RealmAppearanceRows
        canUndo={themeUndo.canUndo}
        look={look}
        onChangeLook={changeLook}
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
