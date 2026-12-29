import type { HarnessList, Settings, SettingsChange } from "@outlore/contracts";
import { isMobileApp } from "../foundation/browser/page";
import type { ServiceClient } from "../foundation/client";
import { DefaultCompanionCard } from "./defaultCompanionCard";
import { PermissionsSetting } from "./permissionsSetting";
import { PhoneUseCard } from "./phoneUse";
import { PresetsCard } from "./presetsCard";
import { WorkshopTabsProvider } from "./workshopTabs";

/** The companions: the one new quests start with, the saved ones, and the permissions they run with. */
export function CompanionsSection({
  client,
  harnesses,
  onPermissions,
  onSave,
  settings,
}: {
  readonly client: ServiceClient;
  readonly harnesses: HarnessList | null;
  /** Opens the standing permissions. */
  readonly onPermissions: () => void;
  readonly onSave: (change: SettingsChange) => void;
  readonly settings: Settings;
}) {
  return (
    <>
      <WorkshopTabsProvider>
        <DefaultCompanionCard client={client} harnesses={harnesses} onSave={onSave} settings={settings} />
        <PresetsCard client={client} onSave={onSave} settings={settings} />
      </WorkshopTabsProvider>
      <PermissionsSetting
        client={client}
        onChange={(defaultPermissionMode) => onSave({ defaultPermissionMode })}
        onOpenStanding={onPermissions}
        settings={settings}
      />
      {isMobileApp && <PhoneUseCard />}
    </>
  );
}
