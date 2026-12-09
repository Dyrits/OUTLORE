import type { ConnectorCard } from "@outlore/contracts";
import { type ReactNode, useRef, useState } from "react";
import { Text, TextInput, View } from "react-native";
import {
  applePermissionLabelOf,
  appsAfterToggle,
  chosenAppsOf,
  installAddressOf,
  remotePermissionNote,
  toolClassLabels,
  toolGroupsOf,
} from "../connectors";
import { messageOf, type ServiceClient } from "../foundation/client";
import { useStyles } from "../foundation/styles";
import { fontSizes, makeThemedStyles, useTheme } from "../foundation/theme";
import { Button } from "../ui/button";
import { SettingsRule } from "../ui/settingsRule";
import { ToggleRow } from "../ui/toggleRow";

/** Runs one request for a panel: the panel is busy meanwhile, shows the refusal in its own words, and can cancel a wait. */
export function useAttempt(onChanged: () => void) {
  const [isBusy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const tokenRef = useRef(0);
  const cancel = () => {
    tokenRef.current += 1;
    setBusy(false);
  };
  const attempt = (work: () => Promise<unknown>, after?: () => void) => {
    const token = tokenRef.current + 1;
    tokenRef.current = token;
    setBusy(true);
    work()
      .then(
        () => {
          if (tokenRef.current !== token) return;
          setError(null);
          onChanged();
          after?.();
        },
        (reason) => {
          if (tokenRef.current !== token) return;
          setError(messageOf(reason));
          onChanged();
        },
      )
      .finally(() => {
        if (tokenRef.current === token) setBusy(false);
      });
  };
  return { attempt, cancel, error, isBusy };
}

/** Runs an asynchronous connector action while tracking busy and error state. */
export type Attempt = ReturnType<typeof useAttempt>["attempt"];

/** One titled block of a connector's panel, set off by a gold rule. */
export function PanelBlock({ children, title }: { children: ReactNode; title: string }) {
  const local = useLocalStyles();
  return (
    <View style={local.block}>
      <SettingsRule />
      <Text style={local.blockTitle}>{title}</Text>
      {children}
    </View>
  );
}

/** Installing a connector: the notice, the apps to offer, and the confirmation that installs it. */
export function InstallBlock({
  attempt,
  isBusy,
  card,
  client,
  isRemote,
}: {
  attempt: Attempt;
  isBusy: boolean;
  card: ConnectorCard;
  client: ServiceClient;
  isRemote: boolean;
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  const local = useLocalStyles();
  const [isInstalling, setInstalling] = useState(false);
  const [apps, setApps] = useState(() => chosenAppsOf(card));
  const [address, setAddress] = useState(() => card.instance?.defaultUrl ?? "");
  if (!isInstalling) return <Button label="Install" onPress={() => setInstalling(true)} />;
  // Only the host's own window chooses the address of a server; a paired device installs at the default one.
  const instanceUrl = isRemote ? null : installAddressOf(card, address);
  return (
    <View style={local.stack}>
      {card.notice !== null && <Text style={styles.body}>{card.notice}</Text>}
      {card.instance !== undefined && !isRemote && (
        <View style={local.tight}>
          <Text style={styles.body}>Server address, if you run it yourself (https):</Text>
          <TextInput
            accessibilityLabel={`${card.name} server address`}
            autoCapitalize="none"
            autoCorrect={false}
            editable={!isBusy}
            onChangeText={setAddress}
            placeholder={card.instance.defaultUrl}
            placeholderTextColor={colors.placeholder}
            style={local.input}
            value={address}
          />
        </View>
      )}
      {card.apps.map((app) => (
        <ToggleRow
          isDisabled={isBusy}
          key={app.id}
          label={app.name}
          onChange={(value) => setApps(value ? [...apps, app.id] : apps.filter((id) => id !== app.id))}
          value={apps.includes(app.id)}
        />
      ))}
      <Button
        isDisabled={isBusy}
        label="I have read this · Install"
        onPress={() =>
          attempt(
            async () => {
              await client.request({
                _tag: "InstallConnector",
                connectorId: card.id,
                hasConfirmedNotice: true,
                ...(card.apps.length > 0 ? { apps } : {}),
                ...(instanceUrl === null ? {} : { instanceUrl }),
              });
              setInstalling(false);
              if (card.apps.length > 0 && !isRemote) {
                await client.request({ _tag: "RequestApplePermission", connectorId: card.id });
              }
            },
            () => setInstalling(false),
          )
        }
      />
      <Button isDisabled={isBusy} isPrimary={false} label="Cancel" onPress={() => setInstalling(false)} />
    </View>
  );
}

/** The apps of a connector that has some (Apple apps): which are chosen, and where macOS permission stands. */
export function AppsBlock({
  attempt,
  isBusy,
  card,
  client,
  isRemote,
}: {
  attempt: Attempt;
  isBusy: boolean;
  card: ConnectorCard;
  client: ServiceClient;
  isRemote: boolean;
}) {
  const styles = useStyles();
  const local = useLocalStyles();
  return (
    <PanelBlock title="Apps">
      {card.apps.map((app) => (
        <View key={app.id} style={local.tight}>
          <ToggleRow
            isDisabled={isBusy}
            label={app.name}
            onChange={(value) =>
              attempt(() =>
                client.request({
                  _tag: "ChooseAppleApps",
                  apps: appsAfterToggle(card, app.id, value),
                  connectorId: card.id,
                }),
              )
            }
            value={app.isChosen}
          />
          {app.isChosen && (
            <Text style={styles.muted}>{applePermissionLabelOf(app.id, app.permission ?? "NotAskedYet")}</Text>
          )}
        </View>
      ))}
      {isRemote ? (
        <Text style={styles.muted}>{remotePermissionNote}</Text>
      ) : (
        <Button
          isDisabled={isBusy}
          isPrimary={false}
          label="Request Apple permission"
          onPress={() => attempt(() => client.request({ _tag: "RequestApplePermission", connectorId: card.id }))}
        />
      )}
    </PanelBlock>
  );
}

/** A connector's tools, grouped by app when it has apps, each with its switch and whether it asks first. */
export function ToolsBlock({
  attempt,
  isBusy,
  card,
  client,
}: {
  attempt: Attempt;
  isBusy: boolean;
  card: ConnectorCard;
  client: ServiceClient;
}) {
  const styles = useStyles();
  const local = useLocalStyles();
  const groups = toolGroupsOf(card);
  return (
    <PanelBlock title="Tools">
      {groups.length === 0 && <Text style={styles.muted}>No tools to show yet.</Text>}
      {groups.map((group) => (
        <View key={group.heading ?? "tools"} style={local.stack}>
          {group.heading !== null && <Text style={styles.body}>{group.heading}</Text>}
          {group.tools.map((tool) => (
            <View key={tool.name} style={local.tight}>
              <ToggleRow
                isDisabled={isBusy}
                label={tool.description}
                onChange={(isOn) =>
                  attempt(() =>
                    client.request({ _tag: "SetConnectorTool", connectorId: card.id, isOn, tool: tool.name }),
                  )
                }
                value={tool.isOn}
              />
              <Text style={styles.muted}>
                {toolClassLabels[tool.class]}
                {tool.class === "Write" ? " · Always allow is offered when asked; manage grants in Permissions." : ""}
              </Text>
            </View>
          ))}
        </View>
      ))}
    </PanelBlock>
  );
}

const useLocalStyles = makeThemedStyles((colors, { fonts, radii }) => ({
  block: { gap: 10 },
  blockTitle: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.base, fontWeight: "700" },
  input: {
    backgroundColor: colors.page,
    borderColor: colors.edge,
    borderRadius: radii.md,
    borderWidth: 1,
    color: colors.text,
    fontFamily: fonts.sans,
    fontSize: fontSizes.md,
    padding: 8,
  },
  stack: { gap: 8 },
  tight: { gap: 3 },
}));
