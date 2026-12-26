import type { MissionDetail } from "@outlore/contracts";
import type { ReactNode } from "react";
import { Text, View } from "react-native";
import { fontSizes, makeThemedStyles } from "../foundation/theme";
import { StateMark } from "../ui/stateMarks";
import { questSubtitleOf, shownStateOf } from "./questHeadingRules";

/** A narrow window's title of a thread: the title itself, with how the thread stands and where it is under it. */
export function QuestHeading({ children, detail }: { children: ReactNode; detail: MissionDetail }) {
  const local = useLocalStyles();
  return (
    <View style={local.heading}>
      {children}
      <View style={local.line}>
        <StateMark size={9} state={shownStateOf(detail)} />
        <Text numberOfLines={1} style={local.subtitle}>
          {questSubtitleOf(detail)}
        </Text>
      </View>
    </View>
  );
}

const useLocalStyles = makeThemedStyles((colors, { fonts }) => ({
  heading: { alignItems: "flex-start", flex: 1, minWidth: 0 },
  line: { alignItems: "center", flexDirection: "row", gap: 5, maxWidth: "100%" },
  subtitle: { color: colors.textMuted, flexShrink: 1, fontFamily: fonts.sans, fontSize: fontSizes.sm },
}));
