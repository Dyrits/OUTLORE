import type { ReactNode } from "react";
import Svg, { Path } from "react-native-svg";
import { emblemPaths } from "../foundation/emblems";

/** The sword that marks a quest elsewhere, with a plus in its open corner: the mark of starting a quest. */
export function NewQuestIcon({ color }: { color: string }) {
  return <CreationIcon color={color} paths={emblemPaths.sword} plus="M6 2.5v6M3 5.5h6" />;
}

function CreationIcon({ color, paths, plus }: { color: string; paths: readonly string[]; plus?: string }) {
  return (
    <Svg
      fill="none"
      height={18}
      stroke={color}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={1.8}
      viewBox="0 0 24 24"
      width={18}
    >
      {paths.map((path) => (
        <Path d={path} key={path} />
      ))}
      {plus !== undefined && <Path d={plus} />}
    </Svg>
  );
}

/** The mark of archiving a quest: an archive box. */
export function ArchiveIcon({ color }: { color: string }) {
  return (
    <LineIcon color={color}>
      <Path d="M3 4h18v4H3z" />
      <Path d="M5 8v11a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8" />
      <Path d="M10 12h4" />
    </LineIcon>
  );
}

export { DeleteIcon } from "../ui/archiveButton";

function LineIcon({ children, color }: { children: ReactNode; color: string }) {
  return (
    <Svg
      fill="none"
      height={15}
      stroke={color}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={1.8}
      viewBox="0 0 24 24"
      width={15}
    >
      {children}
    </Svg>
  );
}
