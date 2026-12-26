import type { MissionDetail } from "@outlore/contracts";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { permissionModeLabels, permissionModeOptions } from "../editors/permissionModes";
import { isSameRunner } from "../editors/presets";
import type { Runner } from "../editors/runner";
import { useHarnesses } from "../editors/runners";
import { useRunnerPicker } from "../editors/useRunnerPicker";
import type { ServiceClient } from "../foundation/client";
import { effortName } from "../foundation/formatting";
import { planLimitsSummaryOf } from "../foundation/labels";
import { fontSizes, makeThemedStyles } from "../foundation/theme";
import { useOwnerAction } from "../foundation/useOwnerAction";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { BottomSheet } from "../ui/bottomSheet";
import { EffortBar } from "../ui/effortBar";
import { ProviderMark } from "../ui/providerMarks";
import {
  permissionChangeOf,
  rowChoiceOf,
  type SheetModel,
  sheetModelsOf,
  shortPermissionLabels,
} from "./phoneCompanionRules";

/**
 * What a thread runs on, chosen from a phone: its model, its effort and its permissions, each change applied at once.
 * A choice of runner shows at once and the next one builds on it, so two quick choices do not undo each other. A
 * refusal of the latest choice shows at the top and leaves it as the host has it.
 */
export function PhoneCompanionChoices({ client, thread }: { client: ServiceClient; thread: MissionDetail["thread"] }) {
  const local = useLocalStyles();
  const { data: harnesses } = useHarnesses(client);
  const { data: panel, error: readError } = useServiceQuery(client, { _tag: "ReadThreadPanel", threadId: thread.id });
  const { data: settings } = useServiceQuery(client, { _tag: "ReadSettings" });
  // Each kind of change has its own controller: a later one of the other kind must not swallow its refusal.
  const runnerAction = useOwnerAction({ concurrency: "latest" });
  const modeAction = useOwnerAction({ concurrency: "latest" });
  const hosted = { accountId: thread.accountId, effort: thread.effort, harness: thread.harness, model: thread.model };
  // The runner last asked for, and the one the thread had then: it stands until the thread moves on or refuses it.
  const [asked, setAsked] = useState<{ next: Runner; over: Runner } | null>(null);
  if (asked !== null && !runnerAction.isPending && !isSameRunner(hosted, asked.over)) setAsked(null);
  const current = asked?.next ?? hosted;
  const hand = ({ accountId, effort, harness, model }: Runner) => {
    setAsked({ next: { accountId, effort, harness, model }, over: hosted });
    void runnerAction
      .run(() => client.request({ _tag: "ChangeThreadRunner", accountId, effort, harness, model, threadId: thread.id }))
      .then((outcome) => {
        if (outcome._tag === "Failed") setAsked(null);
      });
  };
  const { chooseModel, effortOptions, models, picker } = useRunnerPicker({
    client,
    harnesses,
    isAccountShown: true,
    onChange: hand,
    value: current,
  });
  const rows = sheetModelsOf(
    harnesses,
    current,
    models.map((model) => model.id),
    panel?.backups ?? [],
  );
  const ownMode = thread.permissionMode ?? null;
  const usualMode = settings?.defaultPermissionMode ?? null;
  const mode = ownMode ?? usualMode;
  const setMode = (next: typeof ownMode) =>
    void modeAction.run(() => client.request({ _tag: "SetThreadPermissionMode", mode: next, threadId: thread.id }));
  const press = (row: SheetModel) => {
    const choice = rowChoiceOf(current, row);
    if (choice === "model") chooseModel(row.runner.model);
    if (choice === "runner") hand(row.runner);
  };
  const said = [runnerAction.error, modeAction.error, readError].filter((message) => message !== null);
  const limits = panel?.planLimits ?? null;
  return (
    <>
      {said.length > 0 && (
        <Text accessibilityRole="alert" style={local.error}>
          {[...new Set(said)].join("\n")}
        </Text>
      )}
      <Text accessibilityRole="header" style={local.label}>
        Model
      </Text>
      <View accessibilityLabel="Model" accessibilityRole="radiogroup" style={local.card}>
        {rows.map((row, index) => (
          <Pressable
            accessibilityLabel={`${row.title}, ${row.detail}`}
            accessibilityRole="radio"
            accessibilityState={{ checked: row.isCurrent, disabled: row.problem !== null }}
            aria-checked={row.isCurrent}
            disabled={row.problem !== null && !row.isCurrent}
            key={`${row.runner.harness}:${row.runner.accountId}:${row.runner.model}`}
            onPress={() => press(row)}
            style={({ pressed }) => [
              local.row,
              index > 0 && local.ruled,
              pressed && local.pressed,
              row.problem !== null && local.unavailable,
            ]}
          >
            <ProviderMark harness={row.runner.harness} size={22} />
            <View style={local.words}>
              <Text numberOfLines={1} style={local.title}>
                {row.title}
              </Text>
              <Text numberOfLines={1} style={local.detail}>
                {row.detail}
              </Text>
            </View>
            {row.isCurrent && <Text style={local.check}>✓</Text>}
          </Pressable>
        ))}
      </View>
      {effortOptions.length > 1 && (
        <>
          <Text accessibilityRole="header" style={local.label}>
            Effort
          </Text>
          <EffortBar
            accessibilityLabel="Effort"
            isLarge
            label={effortName}
            onChange={(effort) => {
              if (effort !== current.effort) picker.onEffort(effort);
            }}
            options={effortOptions}
            value={current.effort}
          />
        </>
      )}
      {mode !== null && (
        <>
          <Text accessibilityRole="header" style={local.label}>
            Permissions
          </Text>
          <EffortBar
            accessibilityLabel="Permissions"
            isLarge
            label={(option) => shortPermissionLabels[option]}
            onChange={(pressed) => {
              const next = permissionChangeOf(ownMode, usualMode, pressed);
              if (next !== undefined) setMode(next);
            }}
            options={permissionModeOptions}
            value={mode}
          />
          {ownMode === null && <Text style={local.note}>This is the default set in the Workshop.</Text>}
          {ownMode !== null && usualMode !== null && (
            <Pressable accessibilityRole="button" onPress={() => setMode(null)} style={local.back}>
              <Text style={local.link}>Use the default ({permissionModeLabels[usualMode]})</Text>
            </Pressable>
          )}
        </>
      )}
      {limits !== null && limits.windows.length > 0 && (
        <Text style={local.note}>Plan limits: {planLimitsSummaryOf(limits)}</Text>
      )}
      <Text style={local.note}>Other providers and presets are on the model button of the message box.</Text>
    </>
  );
}

/** The Companion sheet of a narrow window's chips. */
export function PhoneCompanionSheet({
  client,
  onClose,
  thread,
}: {
  client: ServiceClient;
  onClose: () => void;
  thread: MissionDetail["thread"];
}) {
  return (
    <BottomSheet onClose={onClose} title="Companion">
      <PhoneCompanionChoices client={client} key={thread.id} thread={thread} />
    </BottomSheet>
  );
}

const useLocalStyles = makeThemedStyles((colors, { fonts, radii }) => ({
  back: { alignSelf: "flex-start", justifyContent: "center", minHeight: 32 },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.lg,
    borderWidth: 1,
    overflow: "hidden",
  },
  check: { color: colors.accentText, fontFamily: fonts.sans, fontSize: fontSizes.lg, fontWeight: "700" },
  detail: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.sm },
  error: { color: colors.dangerText, fontFamily: fonts.sans, fontSize: fontSizes.sm },
  label: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.sm, fontWeight: "700" },
  link: { color: colors.accentText, fontFamily: fonts.sans, fontSize: fontSizes.md, fontWeight: "600" },
  note: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.sm },
  pressed: { backgroundColor: colors.controlHover },
  row: { alignItems: "center", flexDirection: "row", gap: 12, minHeight: 56, paddingHorizontal: 14 },
  ruled: { borderColor: colors.border, borderTopWidth: 1 },
  title: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.base, fontWeight: "600" },
  unavailable: { opacity: 0.45 },
  words: { flex: 1, minWidth: 0 },
}));
