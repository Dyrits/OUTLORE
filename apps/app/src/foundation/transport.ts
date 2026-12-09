import { hostLinkCodes, type OpenTransport, type Transport } from "@outlore/controller";

export type { OpenTransport, Transport, TransportHandlers } from "@outlore/controller";

/** A WebSocket to `endpoint`: the desktop window's way to its local service. */
export const socketTransport =
  (endpoint: string): OpenTransport =>
  (handlers) => {
    const socket = new WebSocket(endpoint);
    socket.onopen = () => handlers.onOpen();
    socket.onerror = () => handlers.onError();
    socket.onmessage = (event) => handlers.onText(event.data);
    socket.onclose = (event) => handlers.onClose(event.code, event.reason);
    return {
      close: () => socket.close(),
      get isOpen() {
        return socket.readyState === WebSocket.OPEN;
      },
      send: (text) => socket.send(text),
    };
  };

/**
 * A transport opened once `opening` gives the transport to open, as the desktop's loopback address is known only
 * after asking the window's bridge: nothing opens if it is closed before then, and an address that cannot be had
 * closes it as a link that could not open, to be tried again later.
 */
export const deferredTransport =
  (opening: Promise<OpenTransport>): OpenTransport =>
  (handlers) => {
    let inner: Transport | null = null;
    let isClosed = false;
    opening.then(
      (open) => {
        if (!isClosed) inner = open(handlers);
      },
      () => {
        if (!isClosed) handlers.onClose(hostLinkCodes.couldNotOpen, "This computer's service could not be reached.");
      },
    );
    return {
      close: () => {
        isClosed = true;
        inner?.close();
      },
      get isOpen() {
        return inner?.isOpen ?? false;
      },
      probe: () => inner?.probe?.(),
      send: (text) => inner?.send(text),
    };
  };
