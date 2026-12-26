import {
  type AccountId,
  type HarnessList,
  type HarnessName,
  type KeyProviderName,
  keyProviders,
} from "@outlore/contracts";
import { Redacted } from "effect";
import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { messageOf, type ServiceClient } from "../foundation/client";
import { useStyles } from "../foundation/styles";
import { useTheme } from "../foundation/theme";
import { Button } from "../ui/button";
import { useFocusAfterMenu } from "../ui/useFocusAfterMenu";
import {
  canSubmitNewKeyAccount,
  canSubmitReplacementKey,
  keyAccountLabelOf,
  keyProvidersOf,
  modelsPlaceholderOf,
  namedModelsOf,
  submittedKeyOf,
  submittedNewKeyOf,
} from "./providerRules";
import { useProviderStyles } from "./providerStyles";

/** What entering a key says: it goes to the Vault once and is never shown again. */
const keyNote = "Shown once as you type; Outlore seals it in the Vault and never shows it again.";

/** A new API key account's provider, name, key and models, at the foot of its harness's card while it is being added. */
export function AddKeyAccount({
  client,
  harness,
  isBusy,
  onChanged,
  onClose,
  onError,
  onSend,
}: {
  client: ServiceClient;
  harness: HarnessName;
  /** A new account is being added from this card, by this form or one before it. */
  isBusy: boolean;
  onChanged: (list: HarnessList) => void;
  onClose: () => void;
  onError: (message: string | null) => void;
  onSend: (request: () => Promise<unknown>) => void;
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  const providerStyles = useProviderStyles();
  const providers = keyProvidersOf(harness);
  const [provider, setProvider] = useState<KeyProviderName | undefined>(providers[0]);
  const [label, setLabel] = useState("");
  const [key, setKey] = useState("");
  const [models, setModels] = useState("");
  if (provider === undefined) return null;
  const named = namedModelsOf(models);
  const add = () => {
    const submitted = submittedNewKeyOf({ isBusy, key, models, provider });
    if (submitted === null) return;
    onSend(() =>
      client
        .request({
          _tag: "AddKeyAccount",
          key: Redacted.make(submitted),
          label: keyAccountLabelOf(provider, label),
          ...(named.length === 0 ? {} : { models: named }),
          provider,
        })
        .then(
          (list) => {
            onClose();
            onChanged(list);
            onError(null);
          },
          (reason) => onError(messageOf(reason)),
        ),
    );
  };
  return (
    <View style={providerStyles.form}>
      <View style={providerStyles.addRow}>
        {providers.map((name) => (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: name === provider }}
            aria-pressed={name === provider}
            key={name}
            onPress={() => setProvider(name)}
          >
            <View style={[providerStyles.pill, name === provider && providerStyles.pillGood]}>
              <Text style={[providerStyles.pillText, name === provider && providerStyles.pillTextGood]}>
                {keyProviders[name].label}
              </Text>
            </View>
          </Pressable>
        ))}
      </View>
      <TextInput
        accessibilityLabel="Name of the API key account"
        autoFocus
        maxLength={80}
        onChangeText={setLabel}
        placeholder={`Name of the account (${keyProviders[provider].label})`}
        style={[styles.input, providerStyles.addInput]}
        value={label}
      />
      <Text style={styles.muted}>{keyNote}</Text>
      <TextInput
        accessibilityLabel={`${keyProviders[provider].label} API key`}
        autoCapitalize="none"
        autoCorrect={false}
        editable={!isBusy}
        onChangeText={setKey}
        placeholder="API key"
        placeholderTextColor={colors.textMuted}
        secureTextEntry
        style={[styles.input, providerStyles.addInput]}
        value={key}
      />
      <TextInput
        accessibilityLabel="Model names"
        autoCapitalize="none"
        autoCorrect={false}
        onChangeText={setModels}
        placeholder={modelsPlaceholderOf(provider)}
        placeholderTextColor={colors.textMuted}
        style={[styles.input, providerStyles.addInput]}
        value={models}
      />
      <View style={providerStyles.addRow}>
        <Button
          isDisabled={!canSubmitNewKeyAccount({ isBusy, key, models, provider })}
          label="Add account"
          onPress={add}
        />
        <Pressable accessibilityRole="button" onPress={onClose}>
          <Text style={styles.link}>Cancel</Text>
        </Pressable>
      </View>
    </View>
  );
}

/** The inline field that replaces an API key account's key; the old one is gone once the new one is sealed. */
export function ReplaceKey({
  accountId,
  client,
  label,
  onChanged,
  onClose,
  onError,
}: {
  accountId: AccountId;
  client: ServiceClient;
  label: string;
  onChanged: (list: HarnessList) => void;
  onClose: () => void;
  onError: (message: string | null) => void;
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  const providerStyles = useProviderStyles();
  const [key, setKey] = useState("");
  const [isBusy, setBusy] = useState(false);
  const keyField = useFocusAfterMenu(true);
  // Enter submits the field as the button does: nothing is sent while it holds only whitespace or a request runs.
  const replace = () => {
    const submitted = submittedKeyOf({ isBusy, key });
    if (submitted === null) return;
    setBusy(true);
    client
      .request({ _tag: "ReplaceAccountKey", accountId, key: Redacted.make(submitted) })
      .then(
        (list) => {
          onClose();
          onChanged(list);
          onError(null);
        },
        (reason) => onError(messageOf(reason)),
      )
      .finally(() => setBusy(false));
  };
  return (
    <View style={providerStyles.keyForm}>
      <Text style={styles.muted}>{keyNote}</Text>
      <TextInput
        accessibilityLabel={`New API key for ${label}`}
        autoCapitalize="none"
        autoCorrect={false}
        editable={!isBusy}
        onChangeText={setKey}
        onSubmitEditing={replace}
        placeholder="New API key"
        placeholderTextColor={colors.textMuted}
        ref={keyField}
        secureTextEntry
        style={[styles.input, providerStyles.addInput]}
        value={key}
      />
      <View style={providerStyles.addRow}>
        <Button isDisabled={!canSubmitReplacementKey({ isBusy, key })} label="Replace key" onPress={replace} />
        <Pressable accessibilityRole="button" onPress={onClose}>
          <Text style={styles.link}>Cancel</Text>
        </Pressable>
      </View>
    </View>
  );
}
