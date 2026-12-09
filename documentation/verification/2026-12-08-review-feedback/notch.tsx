import { createRoot } from "react-dom/client";
import { View } from "react-native";
import { ThemeProvider } from "app-source/foundation/theme";
import { ColumnResizers } from "app-source/shell/columns/columnEdges";
import { ColumnSlot } from "app-source/shell/columns/columnSlot";

const revealed: string[] = [];
const drags: number[] = [];
Object.assign(window, { harness: { drags, revealed } });
const gap = Number(new URLSearchParams(location.search).get("gap") ?? "0");
const plan = { columns: [{ kind: "channel", width: 400 }, { kind: "errand", width: 460 }], gap };
const part = { id: "column-notch-quest", kind: "list", listOf: "quest", onReveal: () => revealed.push("quest"), state: "Resting", title: "Quests" };
const none = { isStraddling: false, left: [], paddingLeft: 0, paddingRight: 0, right: [] };

function Stage({ gap }: { gap: number }) {
  return (
    <ThemeProvider>
      <View style={{ flexDirection: "row", gap, height: 500, width: 860 + gap }}>
        {plan.columns.map((planned) => (
          <ColumnSlot
            gap={gap}
            isLastShown={planned.kind === "errand"}
            islands={null}
            key={planned.kind}
            kind={planned.kind as never}
            notches={(planned.kind === "errand" ? { ...none, isStraddling: true, left: [part] } : none) as never}
            planned={planned as never}
          >
            <View style={{ flex: 1 }} />
          </ColumnSlot>
        ))}
        <ColumnResizers onDrag={(_l, _r, dx) => drags.push(dx)} onEnd={() => {}} onStart={() => {}} plan={{ ...plan, gap } as never} />
      </View>
    </ThemeProvider>
  );
}
const root = createRoot(document.getElementById("root") as HTMLElement);
Object.assign((window as never as { harness: object }).harness, { draw: (next: number) => root.render(<Stage gap={next} />) });
root.render(<Stage gap={0} />);
