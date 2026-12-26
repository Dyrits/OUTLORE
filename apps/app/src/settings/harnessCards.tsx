import type { HarnessInfo, HarnessList } from "@outlore/contracts";
import { type ReactNode, useState } from "react";
import { Text, View } from "react-native";
import type { ServiceClient } from "../foundation/client";
import { harnessLabels } from "../foundation/formatting";
import { useStyles } from "../foundation/styles";
import { Button } from "../ui/button";
import { ProviderMark } from "../ui/providerMarks";
import { AccountRow } from "./accountRows";
import { AddAccount } from "./addAccount";
import { AddKeyAccount } from "./keyAccountForm";
import { canAddAccount, harnessLineOf, keyProvidersOf } from "./providerRules";
import { useProviderStyles } from "./providerStyles";

/** A harness's logo, name and the line under it, with what can be done to it at the right end. */
function HarnessHead({ actions, harness, line }: { actions: ReactNode; harness: HarnessInfo; line: string | null }) {
  const providerStyles = useProviderStyles();
  return (
    <View style={providerStyles.head}>
      <ProviderMark harness={harness.name} size={32} />
      <View style={providerStyles.words}>
        <Text accessibilityRole="header" aria-level={2} style={providerStyles.name}>
          {harnessLabels[harness.name]}
        </Text>
        {line !== null && <Text style={providerStyles.line}>{line}</Text>}
      </View>
      <View style={providerStyles.actions}>{actions}</View>
    </View>
  );
}

/** A failure on a harness's card, read out as it arrives. */
function Problem({ text }: { text: string }) {
  const styles = useStyles();
  const providerStyles = useProviderStyles();
  return (
    <Text accessibilityRole="alert" style={[styles.error, providerStyles.problem]}>
      {text}
    </Text>
  );
}

/**
 * One harness and its accounts in one card: its logo, name, version, whether it can run, Update (or Install when it is
 * missing) and Add account; then the computer's own sign-in and the accounts added here, each signed in through the
 * harness's own sign-in inside Outlore's inline terminal when interactive, so Outlore never sees the credentials
 * (provider-accounts).
 */
export function HarnessCard({
  client,
  error,
  harness,
  isBusy,
  isUpdating,
  onChanged,
  onError,
  onUpdate,
}: {
  client: ServiceClient;
  error: string | null;
  harness: HarnessInfo;
  isBusy: boolean;
  isUpdating: boolean;
  onChanged: (list: HarnessList) => void;
  onError: (message: string | null) => void;
  onUpdate: () => void;
}) {
  const providerStyles = useProviderStyles();
  // Which new account is being entered at the card's foot, if any.
  const [adding, setAdding] = useState<"account" | "key" | null>(null);
  const isReady = harness.problem === null;
  const close = () => setAdding(null);
  const form = { client, harness: harness.name, onChanged, onClose: close, onError };
  return (
    <View style={providerStyles.card}>
      <HarnessHead
        actions={
          <>
            {(!isReady || harness.update !== null) && !isUpdating && (
              <Button isDisabled={isBusy} label={isReady ? "Update" : "Install"} onPress={onUpdate} />
            )}
            {isReady && canAddAccount(harness) && (
              <Button isPrimary={false} label="+ Add account" onPress={() => setAdding("account")} />
            )}
            {isReady && keyProvidersOf(harness.name).length > 0 && (
              <Button isPrimary={false} label="+ Add API key account" onPress={() => setAdding("key")} />
            )}
          </>
        }
        harness={harness}
        line={harnessLineOf(harness, isUpdating)}
      />
      {error !== null && <Problem text={error} />}
      {harness.problem !== null ? (
        error === null && <Problem text={harness.problem} />
      ) : (
        <>
          {harness.accounts.map((account) => (
            <AccountRow
              account={account}
              client={client}
              harness={harness.name}
              key={account.id ?? "own"}
              onChanged={onChanged}
              onError={onError}
            />
          ))}
          {!canAddAccount(harness) && <Text style={providerStyles.note}>Uses this computer's sign-in only.</Text>}
          {adding === "account" && <AddAccount {...form} />}
          {adding === "key" && <AddKeyAccount {...form} />}
        </>
      )}
    </View>
  );
}

/** A harness that is not installed yet, in the "Install another provider" list: its logo, name, Install, and any failure. */
export function MissingRow({
  error,
  harness,
  isBusy,
  isUpdating,
  onInstall,
}: {
  error: string | null;
  harness: HarnessInfo;
  isBusy: boolean;
  isUpdating: boolean;
  onInstall: () => void;
}) {
  const providerStyles = useProviderStyles();
  return (
    <View style={providerStyles.card}>
      <HarnessHead
        actions={!isUpdating && <Button isDisabled={isBusy} label="Install" onPress={onInstall} />}
        harness={harness}
        line={isUpdating ? "Installing…" : null}
      />
      {error !== null && <Problem text={error} />}
    </View>
  );
}
