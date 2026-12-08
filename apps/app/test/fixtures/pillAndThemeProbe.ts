import { createElement } from "react";
import { Text } from "react-native";
import { CrestPill, crestKeyOf, crestPillRealmsOf } from "../../src/crest";
import { useTheme } from "../../src/foundation/themeContext";
import { useRealms } from "../../src/realms/realmContext";

/** Shows the theme and the active Realm as text, beside a Crest pill that switches Realms, for the Realm store tests. */
export function PillAndThemeProbe() {
  const { activeRealm, realms, switchRealm } = useRealms();
  const { colors, scheme } = useTheme();
  return createElement(
    "div",
    null,
    createElement(Text, null, `theme:${scheme}:${colors.page}:${activeRealm.hostId}/${activeRealm.id}`),
    createElement(CrestPill, {
      activeKey: crestKeyOf(activeRealm),
      onSelectRealm: (key) => {
        const match = realms.find((card) => crestKeyOf(card) === key);
        if (match !== undefined) switchRealm(match);
      },
      realms: crestPillRealmsOf(realms),
    }),
  );
}
