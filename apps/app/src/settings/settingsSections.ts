/** The Workshop's sections, in the order the menu lists them; the page shows the one chosen. */
export const settingsSections = [
  { icon: "sliders", id: "defaults", label: "Look and feel" },
  { icon: "shield", id: "realms", label: "Realms" },
  { icon: "code", id: "providers", label: "Providers" },
  { icon: "sliders", id: "companions", label: "Companions" },
  { icon: "code", id: "connectors", label: "Connectors" },
  { icon: "monitor", id: "remote", label: "Remote access" },
  { icon: "chat", id: "messaging", label: "Messaging" },
  { icon: "layers", id: "limits", label: "Limits" },
  { icon: "gem", id: "reserves", label: "Reserves" },
  { icon: "gear", id: "updates", label: "Updates" },
] as const;

/** The identifier of a section of the Workshop. */
export type SettingsSectionId = (typeof settingsSections)[number]["id"];

/** The section the Workshop opens at on every start and every arrival: the first of the menu, Look and feel. */
export const initialSettingsSection: SettingsSectionId = settingsSections[0].id;
