import type { HarnessList } from "@outlore/contracts";
import type { ComponentProps, ReactElement } from "react";
import type { ServiceClient } from "../foundation/client";
import { CompanionPanel, CompanionPicker } from "./companionPicker";
import type { PresetChoice } from "./presets";
import type { Runner } from "./runner";
import { useRunnerPicker } from "./useRunnerPicker";

/** Props shared by the full Companions panel and the compact Companion button that opens it. */
type RunnerControlProps = {
  /** Asks the provider for a model's effort levels when its model list does not give them (OpenCode). */
  client?: ServiceClient;
  /** The Companions tab's fold for what belongs to the thread alone; see `CompanionPickerProps`. */
  extra?: ReactElement;
  harnesses: HarnessList | null;
  /** Whether the account can be chosen; Settings' defaults have none. */
  isAccountShown?: boolean;
  /** Chronicler's own Companion: the Companions tab marks it with ✦. */
  isChronicler?: boolean;
  onChange: (runner: Runner) => void;
  /** The presets the Companions tab offers in a card above the Companion; see `CompanionPickerProps`. */
  presetChoice?: PresetChoice | null;
  value: Runner;
};

/** Full Companions panel drawn directly inside a conversation's Companions tab. */
export function RunnerFullPanel({
  client,
  extra,
  harnesses,
  isAccountShown = true,
  isChronicler = false,
  onChange,
  presetChoice,
  value,
}: RunnerControlProps) {
  const { picker } = useRunnerPicker({ client, harnesses, isAccountShown, onChange, presetChoice, value });
  return (
    <CompanionPanel
      {...picker}
      {...(extra === undefined ? {} : { extra })}
      {...(isChronicler ? { isChronicler } : {})}
    />
  );
}

/** Compact Companion button (or custom trigger) that opens the Companions tab or narrow overlay. */
export function RunnerButton({
  client,
  dockRank,
  extra,
  harnesses,
  isAccountShown = true,
  isChronicler = false,
  isTabOpen = false,
  onChange,
  onDismiss,
  onOpenTab,
  panel,
  presetChoice,
  trigger,
  value,
}: RunnerControlProps & {
  /** Which Companion button the window's Companion tab shows when none was pressed: the lowest rank, else the latest. */
  dockRank?: number;
  /** Whether the pane's Companions tab is shown, so the runner button is selected. */
  isTabOpen?: boolean;
  /** Runs when the narrow overlay closes by its button, backdrop, or native dismiss. */
  onDismiss?: (() => void) | undefined;
  onOpenTab?: (() => void) | undefined;
  /** The Companions tab's own content in place of its folds; see `CompanionPickerProps`. */
  panel?: ReactElement;
  /** Another control in place of a composer's runner button; see `CompanionPicker`. */
  trigger?: ComponentProps<typeof CompanionPicker>["trigger"];
}) {
  const { picker } = useRunnerPicker({ client, harnesses, isAccountShown, onChange, presetChoice, value });
  return (
    <CompanionPicker
      {...picker}
      {...(dockRank === undefined ? {} : { rank: dockRank })}
      {...(extra === undefined ? {} : { extra })}
      {...(panel === undefined ? {} : { panel })}
      {...(isChronicler ? { isChronicler } : {})}
      isTabOpen={isTabOpen}
      onDismiss={onDismiss}
      onOpenTab={onOpenTab}
      {...(trigger === undefined ? {} : { trigger })}
    />
  );
}
