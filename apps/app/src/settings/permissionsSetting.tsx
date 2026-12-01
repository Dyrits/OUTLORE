import type { Settings } from "@outlore/contracts";
import type { ServiceClient } from "../foundation/client";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { PermissionModeCard } from "./permissionModeCard";

/**
 * The Permissions card wired to the service: the default mode from the settings, changed through `onChange`, and the
 * sandbox's problem from the permissions view, which the settings do not carry.
 */
export function PermissionsSetting({
  client,
  onChange,
  onOpenStanding,
  settings,
}: {
  client: ServiceClient;
  onChange: (defaultPermissionMode: Settings["defaultPermissionMode"]) => void;
  onOpenStanding: () => void;
  settings: Settings;
}) {
  const { data: view } = useServiceQuery(client, { _tag: "ReadPermissions", missionId: null }, "permissions-all");
  return (
    <PermissionModeCard
      mode={settings.defaultPermissionMode}
      onChange={onChange}
      onOpenStanding={onOpenStanding}
      sandboxProblem={view?.sandboxProblem ?? null}
    />
  );
}
