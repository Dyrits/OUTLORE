import type { ComponentProps, ReactNode } from "react";
import { View } from "react-native";
import { useStyles } from "../foundation/styles";
import { ConversationRunner } from "./conversationRunner";

/** The selection state and opener of a conversation's Companions tab. */
export type CompanionsTab = { isSelected: boolean; onOpen: () => void };

/** Switches between a conversation and its Companions controls while keeping the draft and feed mounted. */
export function CompanionsTabLayout({
  below,
  companions,
  composer,
  feed,
  ...runner
}: Pick<ComponentProps<typeof ConversationRunner>, "client" | "conversation" | "isChronicler" | "thread"> & {
  /** Takes the room under the message box, as a new quest's choices do; the feed then shares the height with it. */
  below?: ReactNode;
  companions: CompanionsTab | undefined;
  composer: (accessory: ReactNode) => ReactNode;
  feed: ReactNode;
}) {
  const styles = useStyles();
  const isSelected = companions?.isSelected === true;
  const accessory = <ConversationRunner {...runner} isTabOpen={isSelected} onOpenTab={companions?.onOpen} />;

  return (
    <>
      {isSelected && <ConversationRunner {...runner} isFullPanel />}
      <View style={isSelected ? { display: "none" } : styles.flex}>{feed}</View>
      {isSelected && (
        <View style={styles.composerAccessory}>
          <ConversationRunner {...runner} isTabOpen onOpenTab={companions.onOpen} />
        </View>
      )}
      <View style={isSelected && { display: "none" }}>{composer(accessory)}</View>
      {below !== undefined && !isSelected && <View style={styles.flex}>{below}</View>}
    </>
  );
}
