import Svg, { Path } from "react-native-svg";

/** The phone shell's line drawings on a 24 by 24 grid. */
const drawings = {
  archive: ["M4 5h16v4H4z", "M5 9v10h14V9", "M10 13h4"],
  book: ["M6 4h13v16H6a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z", "M5 17h14"],
  chevron: ["M9 6l6 6-6 6"],
  folder: ["M3 7a1 1 0 0 1 1-1h5l2 2h8a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"],
  gauge: ["M4 18a8 8 0 1 1 16 0", "M12 18l4-5"],
  gear: ["M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z", "M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"],
  inbox: ["M4 13l3-8h10l3 8v6H4z", "M4 13h5l1 2h4l1-2h5"],
  map: ["M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z", "M9 4v14M15 6v14"],
  menu: ["M4 7h16M4 12h16M4 17h16"],
  monitor: ["M3 5h18v11H3z", "M9 20h6", "M12 16v4"],
  plus: ["M12 5v14M5 12h14"],
  quests: ["M5 12l4 4L19 6"],
  search: ["M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13z", "M15.5 15.5 20 20"],
} as const satisfies Record<string, ReadonlyArray<string>>;

/** The names of the icons the phone shell draws: the four tabs, the rows of their lists, and the headings' buttons. */
export type PhoneIconName = keyof typeof drawings;

/** One phone shell icon as a stroked line drawing. */
export function PhoneIcon({ color, name, size = 22 }: { color: string; name: PhoneIconName; size?: number }) {
  return (
    <Svg
      fill="none"
      height={size}
      stroke={color}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={1.8}
      viewBox="0 0 24 24"
      width={size}
    >
      {drawings[name].map((path) => (
        <Path d={path} key={path} />
      ))}
    </Svg>
  );
}
