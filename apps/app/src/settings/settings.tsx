import type { SettingsChange } from "@outlore/contracts";
import { type ReactNode, useContext, useRef, useState } from "react";
import { Pressable, ScrollView, type ScrollViewInstance, Text, View } from "react-native";
import { BudgetEditor } from "../editors/budgets";
import { useHarnesses } from "../editors/runners";
import { isMobileApp } from "../foundation/browser/page";
import { messageOf, type ServiceClient } from "../foundation/client";
import { HostMenuContext } from "../foundation/hostContext";
import { useHasSidebar, useHasTopBar } from "../foundation/shellContext";
import { useStyles } from "../foundation/styles";
import { fontSizes, makeThemedStyles } from "../foundation/theme";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { localHostKey } from "../realms";
import { PageHeading } from "../ui/pageHeading";
import { SettingsRule } from "../ui/settingsRule";
import { ToggleRow } from "../ui/toggleRow";
import { UsageScreen } from "../usage";
import { BrowsableRootsCard } from "./browsableRootsCard";
import { ComputerNameCard } from "./computerNameCard";
import { ConnectorsSection } from "./connectorsSection";
import { DefaultCompanionCard } from "./defaultCompanionCard";
import { hostEntriesOf } from "./hostEntries";
import { HostsCard } from "./hostsCard";
import { LimitsSection } from "./limitsSection";
import { LookSection } from "./lookSection";
import { NumberField, NumberSetting } from "./numberSetting";
import { PermissionsSetting } from "./permissionsSetting";
import { PhoneUseCard } from "./phoneUse";
import { PresetsCard } from "./presetsCard";
import { ProvidersSection } from "./providers";
import { RealmSettingsSection } from "./realmSettingsSection";
import { RemoteAccessCard } from "./remoteAccessCard";
import { SettingsCard, SettingsMenu } from "./settingsParts";
import { type SettingsSectionId, settingsSectionOf } from "./settingsSections";
import { UpdatesCard } from "./updatesCard";
import { WorkshopTabsProvider } from "./workshopTabs";

// Stored and wire names keep `intel` so existing data and agents still work: settings keys (`intelHalfLives`, `intelWarningPercent`).

/** One section of the page: its cards, drawn only while the menu has it chosen. */
function Section({ active, children, id }: { active: SettingsSectionId; children: ReactNode; id: SettingsSectionId }) {
  const local = useLocalStyles();
  return id === active ? <View style={local.section}>{children}</View> : null;
}

/** The Workshop (Settings), where the owner chooses how Outlore runs their threads. */
export function SettingsScreen({
  active,
  client,
  onBack,
  onSection,
  onPermissions,
}: {
  active: SettingsSectionId;
  client: ServiceClient;
  onBack: () => void;
  onSection: (section: SettingsSectionId) => void;
  onPermissions: () => void;
}) {
  const styles = useStyles();
  const local = useLocalStyles();
  const hasSidebar = useHasSidebar();
  // With a top bar, the sidebar or the narrow window's Back leads away; the page keeps no Back link.
  const hasTopBar = useHasTopBar();
  const hostMenu = useContext(HostMenuContext);
  const { data: settings, error } = useServiceQuery(client, { _tag: "ReadSettings" });
  const [saveError, setSaveError] = useState<string | null>(null);
  const harnesses = useHarnesses(client);
  const scroll = useRef<ScrollViewInstance>(null);
  const save = (change: SettingsChange) => {
    if (settings === null) return;
    client.request({ _tag: "ChangeSettings", change }).then(
      () => setSaveError(null),
      (reason) => setSaveError(messageOf(reason)),
    );
  };
  const choose = (id: SettingsSectionId) => {
    onSection(id);
    scroll.current?.scrollTo({ animated: false, y: 0 });
  };
  const section = settingsSectionOf(active);
  const removePairedHost = hostMenu?.onRemove;
  const hostsCard =
    hostMenu === null ? null : (
      <HostsCard
        activeHostId={hostMenu.activeId ?? localHostKey}
        hosts={hostEntriesOf(hostMenu)}
        onAddHost={hostMenu.onAdd}
        onChooseHost={(chosen) => {
          if (chosen === localHostKey) {
            hostMenu.onChoose(null);
            return;
          }
          const target = hostMenu.hosts.find((host) => host.id === chosen);
          if (target !== undefined) hostMenu.onChoose(target.id);
        }}
        {...(removePairedHost === undefined
          ? {}
          : {
              onRemoveHost: (chosen: string) => {
                const target = hostMenu.hosts.find((host) => host.id === chosen);
                return target === undefined ? Promise.resolve() : removePairedHost(target.id);
              },
            })}
      />
    );
  return (
    <View style={[local.page, hasSidebar && local.pageWide]}>
      {hasSidebar && <SettingsMenu active={active} onChoose={choose} />}
      <ScrollView
        contentContainerStyle={[local.content, section.id === "reserves" && local.contentFull]}
        ref={scroll}
        style={styles.flex}
      >
        {!hasSidebar && !hasTopBar && (
          <Pressable onPress={onBack}>
            <Text style={[styles.link, local.back]}>← Back</Text>
          </Pressable>
        )}
        {/* A top bar already names the section on a narrow window. */}
        <PageHeading line={section.line} title={!hasSidebar && hasTopBar ? null : section.label} />
        {error !== null && <Text style={local.error}>{error}</Text>}
        {saveError !== null && <Text style={local.error}>{saveError}</Text>}
        {/* The hosts come from the host menu, not ReadSettings, so they stay reachable when that read fails. */}
        {!settings && hostsCard !== null && (
          <Section active={active} id="remote">
            {hostsCard}
          </Section>
        )}
        {settings && (
          <>
            <Section active={active} id="defaults">
              <LookSection
                onStreamRepliesChange={(shouldStreamReplies) => save({ shouldStreamReplies })}
                shouldStreamReplies={settings.shouldStreamReplies}
              />
              <SettingsCard title="Quest upkeep">
                <ToggleRow
                  label="Archive done quests automatically"
                  onChange={(shouldAutoArchive) => save({ shouldAutoArchive })}
                  value={settings.shouldAutoArchive}
                />
                <NumberSetting
                  label="Days after a quest is marked done before it is archived"
                  minimum={1}
                  onInvalid={setSaveError}
                  onSave={(autoArchiveDays) => save({ autoArchiveDays })}
                  value={settings.autoArchiveDays}
                />
                <SettingsRule />
                <ToggleRow
                  label="Open an off-topic message as a new quest without asking when no other quest fits"
                  onChange={(shouldOpenOffTopicMissions) => save({ shouldOpenOffTopicMissions })}
                  value={settings.shouldOpenOffTopicMissions}
                />
                <NumberSetting
                  label="Days a finished or archived quest is still offered as a place to continue a request"
                  minimum={1}
                  onInvalid={setSaveError}
                  onSave={(endedQuestMatchDays) => save({ endedQuestMatchDays })}
                  value={settings.endedQuestMatchDays}
                />
              </SettingsCard>
              <SettingsCard title="Default budget for new quests">
                <BudgetEditor
                  key={`default:${JSON.stringify(settings.defaultMissionBudget)}`}
                  limits={settings.defaultMissionBudget}
                  onSave={(defaultMissionBudget) =>
                    client.request({ _tag: "ChangeSettings", change: { defaultMissionBudget } })
                  }
                  saveLabel="Save default"
                />
              </SettingsCard>
            </Section>
            <Section active={active} id="providers">
              <ComputerNameCard client={client} onRenamed={harnesses.refresh} />
              <ProvidersSection
                client={client}
                harnesses={harnesses.data}
                onChanged={harnesses.setData}
                onRefresh={harnesses.refresh}
              />
            </Section>
            <Section active={active} id="realms">
              <RealmSettingsSection client={client} />
            </Section>
            <Section active={active} id="companions">
              <WorkshopTabsProvider>
                <DefaultCompanionCard client={client} harnesses={harnesses.data} onSave={save} settings={settings} />
                <PresetsCard client={client} onSave={save} settings={settings} />
              </WorkshopTabsProvider>
              <PermissionsSetting
                client={client}
                onChange={(defaultPermissionMode) => save({ defaultPermissionMode })}
                onOpenStanding={onPermissions}
                settings={settings}
              />
              {isMobileApp && <PhoneUseCard />}
            </Section>
            <Section active={active} id="connectors">
              <ConnectorsSection
                client={client}
                onPage={() => scroll.current?.scrollTo({ animated: false, y: 0 })}
                onSave={save}
                settings={settings}
              />
            </Section>
            <Section active={active} id="remote">
              <RemoteAccessCard client={client} />
              {hostsCard}
              <BrowsableRootsCard client={client} />
            </Section>
            <Section active={active} id="messaging">
              <SettingsCard title="Errands opened by agents">
                <ToggleRow
                  label="Show errands opened by agents"
                  onChange={(shouldShowAgentThreads) => save({ shouldShowAgentThreads })}
                  value={settings.shouldShowAgentThreads}
                />
              </SettingsCard>
              <SettingsCard
                title="Chatter guard · messages between quests and errands"
                trailing={
                  <NumberField
                    label="Chatter guard · messages between quests and errands"
                    minimum={2}
                    onInvalid={setSaveError}
                    onSave={(chatterThreshold) => save({ chatterThreshold })}
                    value={settings.chatterThreshold}
                  />
                }
              />
            </Section>
            <Section active={active} id="limits">
              <LimitsSection client={client} onInvalid={setSaveError} onSave={save} settings={settings} />
            </Section>
            <Section active={active} id="reserves">
              <UsageScreen client={client} isEmbedded />
            </Section>
            <Section active={active} id="updates">
              <UpdatesCard />
            </Section>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const useLocalStyles = makeThemedStyles((colors, { fonts }) => ({
  back: { color: colors.highlight },
  content: { gap: 18, maxWidth: 816, paddingHorizontal: 28, paddingVertical: 20, width: "100%" },
  // Reserves lays its graph beside its limits, so it takes the whole width (CHG-1090).
  contentFull: { maxWidth: "100%" },
  error: { color: colors.highlight, fontFamily: fonts.sans, fontSize: fontSizes.md },
  page: { backgroundColor: colors.page, flex: 1 },
  pageWide: { flexDirection: "row" },
  section: { gap: 14 },
}));
