import { StatusBar } from "react-native";
import { useTheme } from "../foundation/theme";

/** The phone's status bar: dark clock and icons over a light app, light ones over a dark app, as the app's look decides. */
export function AppStatusBar() {
  const { scheme } = useTheme();
  return <StatusBar barStyle={scheme === "light" ? "dark-content" : "light-content"} />;
}
