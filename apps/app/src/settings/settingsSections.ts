/** The Workshop's sections, in the order the menu lists them; the page shows the one chosen under its line. */
export const settingsSections = [
  { icon: "sliders", id: "defaults", label: "Look and feel", line: "Each Realm keeps its own theme." },
  { icon: "shield", id: "realms", label: "Realms", line: "Each Realm's name, look, Companion and connectors." },
  {
    icon: "code",
    id: "providers",
    label: "Providers",
    line: "Quests and errands use the account chosen when they start.",
  },
  { icon: "people", id: "companions", label: "Companions", line: "Which model answers, its backups, and permissions." },
  {
    icon: "code",
    id: "connectors",
    label: "Connectors",
    line: "Add a tool once, then switch it on for a Realm, the Borderlands or a quest.",
  },
  { icon: "monitor", id: "remote", label: "Remote access", line: "Control this computer from another Outlore." },
  { icon: "chat", id: "messaging", label: "Messaging", line: "How quests and errands talk to each other." },
  { icon: "gauge", id: "limits", label: "Limits", line: "Briefings, lore and budgets." },
  { icon: "gem", id: "reserves", label: "Reserves", line: "Usage, budgets and plan limits." },
  { icon: "gear", id: "updates", label: "Updates", line: "This version of Outlore and newer ones." },
] as const;

/** The identifier of a section of the Workshop. */
export type SettingsSectionId = (typeof settingsSections)[number]["id"];

/** The section a window with a menu column shows while none was chosen: the first of the menu, Look and feel. */
export const initialSettingsSection: SettingsSectionId = settingsSections[0].id;

/** One section as the menu, its page and a narrow window's list name it. */
export const settingsSectionOf = (id: SettingsSectionId) =>
  settingsSections.find((section) => section.id === id) ?? settingsSections[0];

/**
 * How a narrow window's Workshop list groups the sections. Reserves is not among them: the More tab, which leads to the
 * Workshop, lists it.
 */
export const settingsGroups: ReadonlyArray<{
  readonly label: string;
  readonly sections: ReadonlyArray<SettingsSectionId>;
}> = [
  { label: "This app", sections: ["defaults", "messaging"] },
  { label: "Agents", sections: ["providers", "companions", "connectors"] },
  { label: "Computer", sections: ["realms", "remote", "limits", "updates"] },
];
