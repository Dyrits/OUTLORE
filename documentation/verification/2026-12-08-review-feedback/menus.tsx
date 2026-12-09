import { createRoot } from "react-dom/client";
import { useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { ThemeProvider } from "app-source/foundation/theme";
import { TreeActionMenu } from "app-source/shell/realmSidebar/treeActionMenu";
import { WorkshopMenu } from "app-source/shell/realmSidebar/workshopMenu";

const chosen: string[] = [];
Object.assign(window, { harness: { chosen } });

function Page() {
  const [open, setOpen] = useState<"workshop" | "tree" | null>(null);
  const gear = useRef<View>(null);
  const items = ["Pin", "Move up", "Move down"].map((label) => ({
    accessibilityLabel: label,
    key: label,
    label,
    onPress: () => {
      chosen.push(label);
      setOpen(null);
    },
  }));
  return (
    <View style={{ height: 500 }}>
      <Pressable accessibilityLabel="Outpost actions" accessibilityRole="button" onPress={() => setOpen(open === "tree" ? null : "tree")}>
        <Text>...</Text>
      </Pressable>
      {open === "tree" && <TreeActionMenu accessibilityLabel="Outpost menu" items={items} />}
      <Pressable accessibilityLabel="Gear" accessibilityRole="button" onPress={() => setOpen("workshop")} ref={gear}>
        <Text>gear</Text>
      </Pressable>
      {open === "workshop" && (
        <WorkshopMenu
          onClose={() => setOpen(null)}
          onOpenArchive={() => chosen.push("Archive")}
          onOpenLore={() => chosen.push("Lore")}
          onOpenWorkshop={() => chosen.push("Workshop")}
          trigger={gear}
        />
      )}
    </View>
  );
}

createRoot(document.getElementById("root") as HTMLElement).render(
  <ThemeProvider>
    <Page />
  </ThemeProvider>,
);
