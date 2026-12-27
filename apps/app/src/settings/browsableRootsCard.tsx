import { useState } from "react";
import { Text, TextInput, View } from "react-native";
import type { ServiceClient } from "../foundation/client";
import { useActiveHost } from "../foundation/hostContext";
import { useStyles } from "../foundation/styles";
import { fontSizes, makeThemedStyles, useTheme } from "../foundation/theme";
import { useOwnerAction } from "../foundation/useOwnerAction";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { Button } from "../ui/button";
import { SettingsRule } from "../ui/settingsRule";
import { SettingsCard } from "./settingsParts";

/**
 * The folders open to Outlore (device-pairing, CHG-0253): the host's browsable roots, where the folder picker searches
 * by name. A paired device searches, browses, and makes folders only under them; the host's own window may also type
 * any full path. They start with the home folder, and only the host itself adds or removes one, so a paired device
 * cannot widen its own reach.
 */
export function BrowsableRootsCard({ client }: { client: ServiceClient }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const local = useLocalStyles();
  const host = useActiveHost();
  const isOnHost = host.hostId === null;
  const { data: roots, error: readError } = useServiceQuery(client, {
    _tag: "BrowseFolders",
    path: null,
    shouldIncludeHidden: false,
  });
  const [path, setPath] = useState("");
  const { error, run } = useOwnerAction();
  return (
    <SettingsCard summary="Where Outlore looks for folders" title="Folders open to Outlore">
      <Text style={styles.muted}>
        Outlore searches these when you choose a folder. A paired device can search, browse, and make folders only under
        them. In this computer's own window, a full path typed in the folder picker works anywhere.
      </Text>
      {readError !== null && <Text style={styles.error}>{readError}</Text>}
      {roots?.folders.length === 0 && (
        <Text style={styles.muted}>No folder is open: name searches find nothing, and paired devices see none.</Text>
      )}
      {roots?.folders.map((root) => (
        <View key={root.path} style={local.root}>
          <Text selectable style={[styles.code, local.rootPath]}>
            {root.path}
          </Text>
          {isOnHost && (
            <Button
              isPrimary={false}
              label="Remove"
              onPress={() => void run(() => client.request({ _tag: "RemoveBrowsableRoot", path: root.path }))}
            />
          )}
        </View>
      ))}
      {isOnHost ? (
        <>
          <SettingsRule />
          <View style={local.root}>
            <TextInput
              accessibilityLabel="Folder to open to Outlore"
              autoCapitalize="none"
              autoCorrect={false}
              onChangeText={setPath}
              placeholder="/Volumes/Drive/Code"
              placeholderTextColor={colors.placeholder}
              style={local.input}
              value={path}
            />
            <Button
              isDisabled={path.trim() === ""}
              label="Add folder"
              onPress={() => void run(() => client.request({ _tag: "AddBrowsableRoot", path }).then(() => setPath("")))}
            />
          </View>
        </>
      ) : (
        <Text style={styles.muted}>
          These are set on {host.name} itself. Switch to this computer in the host menu to change them.
        </Text>
      )}
      {error !== null && <Text style={styles.error}>{error}</Text>}
    </SettingsCard>
  );
}

const useLocalStyles = makeThemedStyles((colors, { fonts, radii }) => ({
  input: {
    backgroundColor: colors.page,
    borderColor: colors.edge,
    borderRadius: radii.md,
    borderWidth: 1,
    color: colors.text,
    // The button drops below the field where a narrow window has no room for both.
    flexBasis: 160,
    flexGrow: 1,
    flexShrink: 1,
    fontFamily: fonts.sans,
    fontSize: fontSizes.md,
    minWidth: 0,
    padding: 8,
  },
  root: { alignItems: "center", flexDirection: "row", flexWrap: "wrap", gap: 12, justifyContent: "space-between" },
  rootPath: { flex: 1 },
}));
