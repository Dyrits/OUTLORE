import { Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { fontSizes, makeThemedStyles } from "../foundation/theme";
import { connectorLogos } from "./connectorLogos";

/** A service's logo on a white tile, or its first letter where Outlore knows no logo for it. */
export function ConnectorMark({ id, name }: { id: string; name: string }) {
  const local = useLocalStyles();
  const logo = Object.hasOwn(connectorLogos, id) ? connectorLogos[id] : undefined;
  if (logo === undefined) {
    return (
      <View style={local.letter}>
        <Text style={local.letterText}>{name.slice(0, 1)}</Text>
      </View>
    );
  }
  return (
    <View style={local.tile}>
      <Svg height={20} viewBox={logo.viewBox ?? "0 0 24 24"} width={20}>
        {logo.layers.map(({ fill, path, rule }) => (
          <Path clipRule={rule} d={path} fill={fill} fillRule={rule} key={path} />
        ))}
      </Svg>
    </View>
  );
}

const useLocalStyles = makeThemedStyles((colors, { fonts, radii }) => {
  const box = {
    alignItems: "center",
    borderRadius: radii.md,
    height: 32,
    justifyContent: "center",
    width: 32,
  } as const;
  return {
    letter: { ...box, backgroundColor: colors.controlActive },
    letterText: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.base, fontWeight: "700" },
    // White in every theme: the logos keep their own colours, and several are black or navy.
    tile: { ...box, backgroundColor: "#ffffff", borderColor: colors.border, borderWidth: 1 },
  };
});
