import type { HarnessList } from "@outlore/contracts";
import type { ServiceClient } from "../foundation/client";
import { CompanionBody } from "./companionBody";
import type { PresetChoice } from "./presets";
import type { Runner } from "./runner";
import { useRunnerPicker } from "./useRunnerPicker";

/**
 * A runner's pickers as the content of a fold, as `RunnerPickers` draws them with `isPanel`. The preset editor draws
 * this and not `RunnerPickers`, which reaches the Companion picker, which draws the preset editor.
 */
export function RunnerPanel({
  client,
  harnesses,
  isAccountShown = true,
  onChange,
  presetChoice,
  value,
}: {
  client?: ServiceClient;
  harnesses: HarnessList | null;
  /** Whether the account can be chosen; Settings' defaults have none. */
  isAccountShown?: boolean;
  onChange: (runner: Runner) => void;
  presetChoice?: PresetChoice | null;
  value: Runner;
}) {
  const { picker } = useRunnerPicker({ client, harnesses, isAccountShown, onChange, presetChoice, value });
  return <CompanionBody {...picker} />;
}
