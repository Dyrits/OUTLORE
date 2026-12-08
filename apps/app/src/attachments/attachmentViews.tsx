import type { AttachmentCard } from "@outlore/contracts";
import { memo, useEffect, useMemo, useState } from "react";
import { Image, Pressable, Text, View } from "react-native";
import type { ServiceClient } from "../foundation/client";
import { fontSizes, makeThemedStyles } from "../foundation/theme";
import { ImageLightbox } from "./imageLightbox";
import type { LightboxImage } from "./imageLightboxLogic";
import { loadSentImage, type SentImage, sentImages } from "./sentImage";
import type { AttachedFile } from "./useAttachments";

// How attached images show (message-attachments): thumbnails above the message box with a × to remove them, and on the messages sent.

const thumbnail = 56;

const AttachmentTile = memo(function AttachmentTile({
  file,
  onOpen,
  onRemove,
}: {
  file: AttachedFile;
  onOpen: () => void;
  onRemove: (key: string) => void;
}) {
  const local = useLocalStyles();
  const source = useMemo(() => (file.previewUrl === null ? null : { uri: file.previewUrl }), [file.previewUrl]);
  return (
    <View style={local.tile}>
      {source === null ? (
        <Text numberOfLines={2} style={local.tileName}>
          {file.name}
        </Text>
      ) : (
        <Pressable
          accessibilityLabel={`View ${file.name} larger`}
          accessibilityRole="button"
          onPress={onOpen}
          style={local.tilePress}
        >
          <Image accessibilityLabel={file.name} resizeMode="cover" source={source} style={local.image} />
        </Pressable>
      )}
      {file.card === null && file.previewUrl !== null && <View pointerEvents="none" style={local.uploading} />}
      <Pressable
        accessibilityLabel={`Remove ${file.name}`}
        accessibilityRole="button"
        onPress={() => onRemove(file.key)}
        style={local.remove}
      >
        <Text style={local.removeMark}>×</Text>
      </Pressable>
    </View>
  );
});

/** The images of the message being written, each with a × to take it out before sending; one still being checked or uploaded shows a plain tile. */
export function AttachmentStrip({
  files,
  onRemove,
}: {
  files: ReadonlyArray<AttachedFile>;
  onRemove: (key: string) => void;
}) {
  const local = useLocalStyles();
  const [openKey, setOpenKey] = useState<string | null>(null);
  const previewItems = useMemo(
    (): ReadonlyArray<LightboxImage> =>
      files.flatMap((file) =>
        file.previewUrl === null
          ? []
          : [{ key: file.key, kind: "preview", name: file.name, uri: file.previewUrl } satisfies LightboxImage],
      ),
    [files],
  );
  const openIndex =
    openKey === null ? -1 : previewItems.findIndex((item) => item.kind === "preview" && item.key === openKey);
  if (files.length === 0) return null;
  return (
    <>
      <View style={local.strip}>
        {files.map((file) => (
          <AttachmentTile file={file} key={file.key} onOpen={() => setOpenKey(file.key)} onRemove={onRemove} />
        ))}
      </View>
      {openIndex >= 0 && (
        <ImageLightbox initialIndex={openIndex} items={previewItems} onClose={() => setOpenKey(null)} />
      )}
    </>
  );
}

const SentImageTile = memo(function SentImageTile({
  card,
  client,
  onOpen,
}: {
  card: AttachmentCard;
  client: ServiceClient;
  onOpen: () => void;
}) {
  const local = useLocalStyles();
  const [image, setImage] = useState<SentImage | null>(() => {
    const cached = sentImages.peek(card.id);
    return cached === null ? null : { status: "ready", uri: cached };
  });
  const [attempt, setAttempt] = useState(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new attempt is the retry the owner asked for.
  useEffect(() => {
    const cached = sentImages.peek(card.id);
    if (cached !== null) {
      setImage((current) =>
        current?.status === "ready" && current.uri === cached ? current : { status: "ready", uri: cached },
      );
      return;
    }
    let isCurrent = true;
    setImage(null);
    loadSentImage(sentImages, card.id, () => client.request({ _tag: "ReadAttachment", attachmentId: card.id })).then(
      (loaded) => isCurrent && setImage(loaded),
    );
    return () => {
      isCurrent = false;
    };
  }, [client, card.id, attempt]);
  const source = useMemo(() => (image?.status === "ready" ? { uri: image.uri } : null), [image]);
  return (
    <View style={[local.sent, image?.status === "failed" && local.sentFailed]}>
      {source !== null ? (
        <Pressable
          accessibilityLabel={`View ${card.name} larger`}
          accessibilityRole="button"
          onPress={onOpen}
          style={local.sentPress}
        >
          <Image accessibilityLabel={card.name} resizeMode="cover" source={source} style={local.sentImage} />
        </Pressable>
      ) : (
        <Text numberOfLines={2} style={local.tileName}>
          {card.name}
        </Text>
      )}
      {image?.status === "failed" && (
        <View style={local.failure}>
          <Text accessibilityRole="alert" style={local.failureText}>
            {image.message}
          </Text>
          <Pressable
            accessibilityLabel={`Retry loading ${card.name}`}
            accessibilityRole="button"
            onPress={() => setAttempt((current) => current + 1)}
          >
            <Text style={local.retry}>Retry</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
});

/** The images a sent message carries, as thumbnails under its text; pressing one opens it larger in a panel. */
export const MessageImages = memo(function MessageImages({
  cards,
  client,
}: {
  cards: ReadonlyArray<AttachmentCard>;
  client: ServiceClient;
}) {
  const local = useLocalStyles();
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const items = useMemo(
    (): ReadonlyArray<LightboxImage> =>
      cards.map((card) => ({ attachmentId: card.id, kind: "sent", name: card.name }) satisfies LightboxImage),
    [cards],
  );
  if (cards.length === 0) return null;
  return (
    <>
      <View style={local.strip}>
        {cards.map((card, index) => (
          <SentImageTile card={card} client={client} key={card.id} onOpen={() => setOpenIndex(index)} />
        ))}
      </View>
      {openIndex !== null && (
        <ImageLightbox client={client} initialIndex={openIndex} items={items} onClose={() => setOpenIndex(null)} />
      )}
    </>
  );
});

const useLocalStyles = makeThemedStyles((colors, { fonts, radii }) => ({
  failure: { gap: 2, padding: 4 },
  failureText: { color: colors.dangerText, fontFamily: fonts.sans, fontSize: fontSizes.sm },
  image: { borderRadius: radii.md, height: thumbnail, width: thumbnail },
  remove: {
    alignItems: "center",
    backgroundColor: colors.sidebar,
    borderRadius: radii.pill,
    height: 18,
    justifyContent: "center",
    position: "absolute",
    right: -5,
    top: -5,
    width: 18,
  },
  removeMark: { color: colors.onGround, fontFamily: fonts.sans, fontSize: 13, lineHeight: 16 },
  retry: { color: colors.textDim, fontFamily: fonts.sans, fontSize: fontSizes.sm, textDecorationLine: "underline" },
  sent: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    height: 96,
    justifyContent: "center",
    overflow: "hidden",
    width: 96,
  },
  sentFailed: { height: "auto", minHeight: 96, overflow: "visible" },
  sentImage: { height: 96, width: 96 },
  sentPress: { height: 96, width: 96 },
  strip: { flexDirection: "row", flexWrap: "wrap", gap: 8, paddingTop: 6 },
  tile: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    height: thumbnail,
    justifyContent: "center",
    width: thumbnail,
  },
  tileName: { color: colors.textDim, fontFamily: fonts.sans, fontSize: fontSizes.sm, padding: 4 },
  tilePress: { borderRadius: radii.md, height: thumbnail, width: thumbnail },
  uploading: { backgroundColor: colors.canvas, borderRadius: radii.md, inset: 0, opacity: 0.5, position: "absolute" },
}));
