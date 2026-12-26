import { useRef, useState } from "react";

/** The new account form open at a provider card's foot. `turn` tells one opening from the next. */
export type FootForm = { readonly kind: "account" | "key"; readonly turn: number };

/**
 * A provider card's foot form and the one new-account request that may run at a time. The card holds both, so they
 * outlast a form that is cancelled or switched while its request runs.
 */
export function useFootForm() {
  const [form, setForm] = useState<FootForm | null>(null);
  const [isSending, setSending] = useState(false);
  const turns = useRef(0);
  const sending = useRef(false);
  const open = (kind: FootForm["kind"]) => {
    turns.current += 1;
    setForm({ kind, turn: turns.current });
  };
  // Closes the opening it was made for and no later one.
  const closerOf = (turn: number) => () => setForm((current) => (current?.turn === turn ? null : current));
  const send = (request: () => Promise<unknown>) => {
    if (sending.current) return;
    sending.current = true;
    setSending(true);
    void request().finally(() => {
      sending.current = false;
      setSending(false);
    });
  };
  return { closerOf, form, isSending, open, send };
}
