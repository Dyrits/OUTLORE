import { useEffect, useRef } from "react";
import { Linking, Platform } from "react-native";
import { isMobileApp } from "./browser/page";
import { arrive, noArrivals } from "./pairingLinkArrivals";
import { pairingOfferOf } from "./pairingOffer";

/**
 * Hands pairing links from every platform entry (phone URL events, browser hash fragment, desktop protocol handler) to
 * `offerPairing` for confirmation in Add a host, never pairing automatically (device-pairing).
 */
export function usePairingLinks(offerPairing: (link: string) => void, usesRemoteHost: boolean) {
  // The latest callback, so native listeners are set up once without re-reading the initial link.
  const offer = useRef(offerPairing);
  offer.current = offerPairing;
  useEffect(() => {
    if (Platform.OS === "web") return;
    let arrivals = noArrivals;
    const receive = (url: string | null | undefined) => {
      const next = arrive(arrivals, url ?? null, Date.now());
      arrivals = next.state;
      if (next.link !== null) offer.current(next.link);
    };
    // Listening comes first, so a link that arrives while the starting link is read is not missed.
    const subscription = Linking.addEventListener("url", ({ url }) => receive(url));
    Linking.getInitialURL().then(receive, () => {});
    return () => subscription.remove();
  }, []);

  // A browser opened at `<web app>/#<code>` strips the fragment immediately so reloads never re-offer a spent code.
  useEffect(() => {
    if (!usesRemoteHost || isMobileApp) return;
    const takeFragment = () => {
      const link = window.location.hash;
      if (pairingOfferOf(link, { hasHosts: false, isBrowser: usesRemoteHost }) === null) return;
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
      offerPairing(link);
    };
    takeFragment();
    window.addEventListener("hashchange", takeFragment);
    return () => window.removeEventListener("hashchange", takeFragment);
  }, [usesRemoteHost, offerPairing]);

  // The desktop app is opened with `outlore://pair#<code>`; the window listens first, then asks for what came before.
  useEffect(() => {
    const bridge = window.outlore?.pairingLinks;
    if (bridge === undefined) return;
    const stop = bridge.listen(offerPairing);
    bridge.take().then(
      (link) => {
        if (link !== null) offerPairing(link);
      },
      () => {},
    );
    return stop;
  }, [offerPairing]);
}
