import type { MissionDetail } from "@outlore/contracts";
import { type ReactNode, useState } from "react";
import { Modal, Pressable, Text, View } from "react-native";
import type { ServiceClient } from "../foundation/client";
import { allMissions } from "../foundation/queries";
import { fontSizes, makeThemedStyles, outlineOf } from "../foundation/theme";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { outpostLabelOf } from "../outposts/outpostLabels";
import { Backdrop } from "../ui/backdrop";
import { MoveQuestModal } from "./moveQuestModal";
import { type Destination, type MoveConfirmation, moveConfirmationOf, noOutpostDestination } from "./questMove";

/**
 * The quest panel's outpost row: it names the outpost the quest is in, and pressing it lists the other places the quest can
 * go, including out of its outpost. It is the way to move a quest on a phone, and without dragging it in the sidebar.
 * Choosing a place asks for the same confirmation as a drop does; nothing moves before the owner confirms.
 */
export function QuestOutpost({
  client,
  mission,
  renderRow,
}: {
  client: ServiceClient;
  mission: MissionDetail["mission"];
  /** Draws the row that opens the list, given what pressing it runs; the panel supplies its own row. */
  renderRow: (onPress: () => void) => ReactNode;
}) {
  const local = useLocalStyles();
  const { data } = useServiceQuery(client, allMissions);
  const [isChoosing, setIsChoosing] = useState(false);
  const [pending, setPending] = useState<{ confirmation: MoveConfirmation; destination: Destination } | null>(null);
  const outposts = data?.workspaces ?? [];
  const places: ReadonlyArray<Destination> = [
    ...(mission.workspaceId === null ? [] : [noOutpostDestination]),
    ...outposts
      .filter((outpost) => outpost.id !== mission.workspaceId)
      .map((outpost) => ({ id: outpost.id, name: outpostLabelOf(outpost, outposts) })),
  ];
  const choose = (destination: Destination) => {
    setIsChoosing(false);
    const confirmation = moveConfirmationOf(mission, destination);
    if (confirmation !== null) setPending({ confirmation, destination });
  };
  return (
    <>
      {renderRow(() => setIsChoosing(true))}
      {isChoosing && (
        <Modal
          accessibilityLabel={`Move "${mission.title}" to…`}
          animationType="fade"
          onRequestClose={() => setIsChoosing(false)}
          transparent
          visible
        >
          <View style={local.backdrop}>
            <Backdrop label="Close" onPress={() => setIsChoosing(false)} />
            <View style={local.menu}>
              <Text style={local.title}>Move "{mission.title}" to…</Text>
              {places.length === 0 && <Text style={local.empty}>There is no other place to move it to.</Text>}
              {places.map((place) => (
                <Pressable
                  accessibilityRole="button"
                  key={place.id ?? "none"}
                  onPress={() => choose(place)}
                  style={({ pressed }) => [local.option, pressed && local.pressed]}
                >
                  <Text style={local.optionText}>{place.id === null ? "No outpost" : place.name}</Text>
                </Pressable>
              ))}
              <Pressable accessibilityRole="button" onPress={() => setIsChoosing(false)} style={local.option}>
                <Text style={local.optionText}>Cancel</Text>
              </Pressable>
            </View>
          </View>
        </Modal>
      )}
      {pending !== null && (
        <MoveQuestModal
          confirmation={pending.confirmation}
          onCancel={() => setPending(null)}
          onConfirm={() =>
            client.request({ _tag: "MoveQuest", missionId: mission.id, outpostId: pending.destination.id })
          }
        />
      )}
    </>
  );
}

const useLocalStyles = makeThemedStyles((colors, { fonts, outlineWidth, radii }) => {
  const outline = outlineOf(colors, outlineWidth);
  return {
    backdrop: {
      alignItems: "center",
      backgroundColor: "rgba(5,10,18,0.7)",
      flex: 1,
      justifyContent: "center",
      padding: 20,
    },
    empty: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.md },
    menu: {
      ...outline,
      backgroundColor: colors.page,
      borderRadius: radii.xl,
      gap: 8,
      maxWidth: 420,
      padding: 20,
      width: "100%",
    },
    option: {
      ...outline,
      backgroundColor: colors.canvas,
      borderRadius: radii.sm,
      paddingHorizontal: 12,
      paddingVertical: 9,
    },
    optionText: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.base, fontWeight: "600" },
    pressed: { backgroundColor: colors.controlHover },
    title: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.lg, fontWeight: "700" },
  };
});
