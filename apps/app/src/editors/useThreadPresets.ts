import type { Request, Settings, ThreadId } from "@outlore/contracts";
import type { ServiceClient } from "../foundation/client";
import type { OwnerAction } from "../foundation/ownerAction";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { sendPresetEdit } from "./presetSession";
import { type PresetChoice, presetChangeOf, presetsOf } from "./presets";

/** What a thread's presets ask of the service: the one request it sends. */
type PresetClient = { request: (request: Request) => Promise<unknown> };

/**
 * The presets of a thread's Companions tab for the settings and backups read: what choosing one asks of the service
 * through the caller's shared action runner, and what edits the library. Editing a preset sends only
 * `ChangeCompanionPreset`; the session decides whether to hand it over to the thread.
 */
export const presetChoiceOf = (
  client: PresetClient,
  threadId: ThreadId,
  settings: Pick<Settings, "companionPresets" | "tiers">,
  backups: PresetChoice["backups"],
  run: OwnerAction["run"],
): PresetChoice => ({
  backups,
  onEdit: sendPresetEdit(client),
  onPreset: (preset) =>
    run(() => client.request({ _tag: "ChangeThreadRunner", ...presetChangeOf(preset), threadId })).then(() => {}),
  presets: presetsOf(settings.tiers, settings.companionPresets),
});

/** What a thread's Companion picker needs to offer the presets: the thread's current backups, the Workshop's presets, and what choosing one sends through `run`. */
export function useThreadPresets(
  client: ServiceClient,
  threadId: ThreadId,
  run: OwnerAction["run"],
): PresetChoice | null {
  const { data: settings } = useServiceQuery(client, { _tag: "ReadSettings" });
  const { data: panel } = useServiceQuery(client, { _tag: "ReadThreadPanel", threadId });
  return settings === null ? null : presetChoiceOf(client, threadId, settings, panel?.backups ?? null, run);
}
