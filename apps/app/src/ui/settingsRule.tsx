import { View } from "react-native";
import { makeThemedStyles } from "../foundation/theme";

/** A thin gold rule between the blocks of one card. */
export function SettingsRule() {
  const styles = useStyles();
  return <View style={styles.rule} />;
}

const useStyles = makeThemedStyles((colors) => ({
  rule: { backgroundColor: colors.edge, height: 1, opacity: 0.6 },
}));
