import type { AccountId, AccountStatus, HarnessList, HarnessName } from "@outlore/contracts";
import { type ComponentRef, useEffect, useRef, useState } from "react";
import { Text, TextInput, View } from "react-native";
import { messageOf, type ServiceClient } from "../foundation/client";
import { harnessLabels } from "../foundation/formatting";
import { useStyles } from "../foundation/styles";
import { useTheme } from "../foundation/theme";
import { useOwnerAction } from "../foundation/useOwnerAction";
import { InlineTerminal } from "../terminal/inlineTerminal";
import { ActionMenu } from "../ui/actionMenu";
import { Button } from "../ui/button";
import { RowIcon } from "../ui/rowIcons";
import { ReplaceKey } from "./keyAccountForm";
import { useProviderStyles } from "./providerStyles";

/** What a sign-in state says on an account's badge. */
const signInLabels = {
  SignedIn: "Signed in",
  SignedOut: "Signed out",
  Unknown: "Sign-in unknown",
} as const satisfies Record<AccountStatus["signIn"], string>;

/** A small pill: a mark and a word, green with a tick when the thing is fine and quiet with a dot otherwise. */
function StatusPill({ isGood, label }: { isGood: boolean; label: string }) {
  const providerStyles = useProviderStyles();
  return (
    <View style={[providerStyles.pill, isGood && providerStyles.pillGood]}>
      {isGood ? (
        <Text style={[providerStyles.pillText, providerStyles.pillTextGood]}>✓</Text>
      ) : (
        <View style={providerStyles.pillDot} />
      )}
      <Text style={[providerStyles.pillText, isGood && providerStyles.pillTextGood]}>{label}</Text>
    </View>
  );
}

/** One account of a harness: its name, sign-in state, and the actions on it, with the inline terminal while an interactive sign-in runs. */
export function AccountRow({
  account,
  client,
  harness,
  onChanged,
  onError,
}: {
  account: AccountStatus;
  client: ServiceClient;
  harness: HarnessName;
  onChanged: (list: HarnessList) => void;
  onError: (message: string | null) => void;
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  const providerStyles = useProviderStyles();
  // "Browser" while a sign-in without a terminal waits for the owner in the browser; "Terminal" while an interactive sign-in runs inside Outlore's inline terminal.
  const [signingIn, setSigningIn] = useState<
    | null
    | { readonly _tag: "Browser" }
    | { readonly _tag: "Terminal"; readonly terminalId: string; readonly title: string }
  >(null);
  // The new name while renaming; null when not. A harness's own sign-in may be left blank to take the computer's name.
  const [name, setName] = useState<string | null>(null);
  const nameField = useRef<ComponentRef<typeof TextInput>>(null);
  const isRenaming = name !== null;
  // The menu that starts a rename hands focus back to its button as it closes, a moment after the field appears, so the
  // field takes it after that.
  useEffect(() => {
    if (!isRenaming) return;
    const timer = setTimeout(() => nameField.current?.focus(), 80);
    return () => clearTimeout(timer);
  }, [isRenaming]);
  // Whether the field that replaces an API key account's key is open.
  const [isReplacingKey, setReplacingKey] = useState(false);
  // One change to the account at a time: a second press while one is on its way is dropped.
  const change = useOwnerAction();
  const refreshHarnesses = () =>
    void client.request({ _tag: "ListHarnesses" }).then(
      (list) => onChanged(list),
      (reason) => onError(messageOf(reason)),
    );
  const signIn = () => {
    // A second press while the first waits would collide with it on the harness's local port.
    if (signingIn?._tag === "Browser") return;
    setSigningIn({ _tag: "Browser" });
    return client.request({ _tag: "SignInAccount", accountId: account.id, harness }).then(
      (result) => {
        if (result._tag === "Finished") {
          setSigningIn(null);
          onChanged(result.harnesses);
        } else {
          setSigningIn({ _tag: "Terminal", terminalId: result.terminal.terminalId, title: result.terminal.title });
        }
        onError(null);
      },
      (reason) => {
        setSigningIn(null);
        onError(messageOf(reason));
      },
    );
  };
  const remove = (accountId: AccountId) =>
    change.run(() =>
      client.request({ _tag: "RemoveAccount", accountId }).then(
        (list) => {
          onChanged(list);
          onError(null);
        },
        (reason) => onError(messageOf(reason)),
      ),
    );
  const rename = (label: string) =>
    change.run(() =>
      client
        .request(
          account.id === null
            ? { _tag: "RenameOwnAccount", harness, label }
            : { _tag: "RenameAccount", accountId: account.id, label },
        )
        .then(
          (list) => {
            setName(null);
            onChanged(list);
            onError(null);
          },
          (reason) => onError(messageOf(reason)),
        ),
    );
  const accountId = account.id;
  const actions = [
    { label: "Rename", onPress: () => setName(account.label) },
    // An API key account has no sign-in to run: its key is what it takes.
    account.keyProvider === undefined
      ? { label: account.signIn === "SignedIn" ? "Sign in again" : "Sign in", onPress: signIn }
      : { label: "Replace API key", onPress: () => setReplacingKey(true) },
    ...(accountId === null ? [] : [{ label: "Remove", onPress: () => remove(accountId) }]),
  ];
  return (
    <View style={providerStyles.accountBlock}>
      <View style={providerStyles.account}>
        <View style={providerStyles.accountIcon}>
          <RowIcon name="account" tint={colors.textMuted} />
        </View>
        <View style={providerStyles.accountWords}>
          {name === null ? (
            <Text numberOfLines={1} style={providerStyles.accountName}>
              {account.label}
            </Text>
          ) : (
            <TextInput
              accessibilityLabel={`Name of the ${harnessLabels[harness]} account ${account.label}`}
              maxLength={80}
              onChangeText={setName}
              onSubmitEditing={() => rename(name)}
              placeholder={accountId === null ? "Blank takes the computer's name" : "Name of the account"}
              ref={nameField}
              style={[styles.input, providerStyles.renameInput]}
              value={name}
            />
          )}
          <Text style={providerStyles.line}>
            {signingIn?._tag === "Browser"
              ? "Finish signing in in your browser."
              : signingIn?._tag === "Terminal"
                ? "Finish signing in below."
                : (account.detail ?? (accountId === null ? "This computer's sign-in" : "Added account"))}
          </Text>
        </View>
        <View style={providerStyles.actions}>
          {name === null ? (
            <StatusPill isGood={account.signIn === "SignedIn"} label={signInLabels[account.signIn]} />
          ) : (
            <>
              <Button
                isDisabled={name.trim() === account.label || (accountId !== null && name.trim() === "")}
                label="Save"
                onPress={() => rename(name)}
              />
              <Button isPrimary={false} label="Cancel" onPress={() => setName(null)} />
            </>
          )}
          <ActionMenu
            accessibilityLabel={`More for ${harnessLabels[harness]} account ${account.label}`}
            actions={actions}
          />
        </View>
      </View>
      {isReplacingKey && accountId !== null && (
        <ReplaceKey
          accountId={accountId}
          client={client}
          label={account.label}
          onChanged={onChanged}
          onClose={() => setReplacingKey(false)}
          onError={onError}
        />
      )}
      {signingIn?._tag === "Terminal" && (
        <InlineTerminal
          client={client}
          mode="command"
          onClose={() => {
            setSigningIn(null);
            refreshHarnesses();
          }}
          onExit={(exitCode) => {
            refreshHarnesses();
            if (exitCode === 0) {
              void client.request({ _tag: "CloseTerminal", id: signingIn.terminalId }).catch(() => {});
              setSigningIn(null);
            }
          }}
          terminalId={signingIn.terminalId}
          title={signingIn.title}
        />
      )}
    </View>
  );
}
