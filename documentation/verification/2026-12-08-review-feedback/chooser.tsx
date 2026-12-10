import { createRoot } from "react-dom/client";
import { useState } from "react";
import { Text, TextInput, View } from "react-native";
import { ThemeProvider } from "app-source/foundation/theme";
import { PhoneBar } from "app-source/shell/phoneBar";
import { PhoneChooser } from "app-source/shell/phoneChooser";

const log: string[] = [];
const client = {
  request: () => new Promise(() => {}),
  subscribe: () => () => {},
} as never;
const selection = { errand: "e1", outpost: { id: "o1", name: "One" }, quest: "q1" } as never;
const titles = { errands: "Choose an errand", outposts: "Choose an outpost", quests: "Choose a quest" };
const rows = ["Alpha", "Beta"].map((name) => ({
  choice: { kind: "outpost", outpost: { id: name, name } } as never,
  isSelected: false,
  key: name,
  name,
  note: "note",
  state: null,
}));

function Page() {
  const [chooser, setChooser] = useState<keyof typeof titles | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  Object.assign(window, { harness: { log, open: setChooser, rename: () => setFailure("renamed") } });
  const close = () => {
    log.push("close");
    setChooser(null);
  };
  return (
    <View style={{ flex: 1 }}>
      <TextInput accessibilityLabel="Behind" />
      <PhoneBar
        client={client}
        onChronicle={() => log.push("chronicle")}
        onHold={(tab) => setChooser(tab)}
        onTap={(tab) => {
          log.push("tap " + tab);
          setChooser(tab);
        }}
        selection={selection}
        tab="outposts"
      />
      {chooser !== null && (
        <PhoneChooser
          choices={rows}
          creation={{ name: "New " + chooser, note: "make one" }}
          failure={failure}
          onChoose={(choice) => {
            log.push("choose");
            setChooser(null);
          }}
          onClose={close}
          onCreate={() => log.push("create")}
          title={titles[chooser] + (failure ?? "")}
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
