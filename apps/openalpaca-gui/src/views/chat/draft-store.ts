/**
 * The composer's draft, for the life of the window (N-GUI-2).
 *
 * The text the person is typing was `useState` inside `useChatSession`, and
 * the views are swapped, not stacked (`App.tsx`'s `renderView`), so a look
 * at the Library or Settings threw away whatever was half written. It lives
 * here instead, above the view, as the one place the composer's text is read
 * from and written to: the box, a send taking it, a refusal giving it back.
 *
 * Memory only, never persisted: drafts that survive a quit are not built (the
 * owner's ruling). A reload clears it.
 *
 * `revision` counts every change the person makes to what the box holds — a
 * keystroke, a chip added or removed — and a send taking the text, so a late
 * answer can tell whether the box is still as its send left it (`take` →
 * `restoreIfUntouched`).
 *
 * The send records (`ops`) live here for the same reason: a send's answer can
 * arrive after the chat view unmounted, and what it says must still be there
 * when the person comes back. Each carries its **origin** — the connection
 * generation, the verified store's root, the conversation — and is shown
 * only there (`showsAt`); its text goes back into the box only at that exact
 * origin with nothing changed since (`canRefill`).
 */

import { create } from "zustand";

import { subscribeConnection, subscribeInstanceChange } from "@/lib/connection";
import { useSessionSelection } from "@/stores/session";
import { useStoreScope } from "@/stores/store-scope";

import type { SendFailure } from "./send-outcome";

/** Where a send was made from. */
export interface SendOrigin {
  /** The connection generation: ends when the connection drops or the daemon is replaced. */
  gen: number;
  /** The served store's verified root; `null` while it is not yet known. */
  root: string | null;
  /** The conversation the box addressed; `null` before the lane has one. */
  conv: string | null;
}

/** A chat send that did not plainly succeed, kept where it was made. */
export interface SendOp {
  id: number;
  origin: SendOrigin;
  failure: SendFailure;
  /** The words on its status line. */
  line: string;
  /** Its text, read-only; `""` when it went back in the box or none is kept. */
  text: string;
  /** Its files that did not go back in the box, by name, read-only. */
  files: string[];
}

export interface DraftState {
  text: string;
  revision: number;
  gen: number;
  /** The conversation the daemon last reported for this window's lane. */
  shownConversation: string | null;
  ops: SendOp[];
  /** The person's own edit (or a steer/queue path's, as before). */
  setText: (value: string) => void;
  /** The person changed the box's chips. */
  touch: () => void;
  /**
   * A send takes the text: the box is emptied and the revision the send left
   * behind is returned, so its answer can find the box untouched or not.
   */
  take: () => number;
  /**
   * Put a send's text back only when nothing changed the box since `take`
   * returned `postClearRev`. Returns whether it was put back.
   */
  restoreIfUntouched: (text: string, postClearRev: number) => boolean;
  noteConversation: (id: string | null) => void;
  record: (op: Omit<SendOp, "id">) => void;
  /**
   * A new send from `origin`: the status lines of earlier sends there go, as
   * the one error line always did. A kept copy of text (an unsent draft, a
   * send whose status is unknown) stays for the run.
   */
  clearLinesAt: (origin: SendOrigin) => void;
  discard: (id: number) => void;
  /** Tests, and a fresh window. */
  reset: () => void;
}

let nextOpId = 1;

export const useDraft = create<DraftState>((set, get) => ({
  text: "",
  revision: 0,
  gen: 0,
  shownConversation: null,
  ops: [],

  setText: (value) =>
    set((state) =>
      state.text === value
        ? state
        : { text: value, revision: state.revision + 1 },
    ),

  touch: () => set((state) => ({ revision: state.revision + 1 })),

  take: () => {
    const revision = get().revision + 1;
    set({ text: "", revision });
    return revision;
  },

  restoreIfUntouched: (text, postClearRev) => {
    if (get().revision !== postClearRev) return false;
    set({ text, revision: postClearRev + 1 });
    return true;
  },

  noteConversation: (id) => set({ shownConversation: id }),

  record: (op) =>
    set((state) => ({ ops: [...state.ops, { ...op, id: nextOpId++ }] })),

  clearLinesAt: (origin) =>
    set((state) => ({
      ops: state.ops.filter(
        (op) =>
          !showsAt(op.origin, origin) ||
          (op.text !== "" && op.failure !== "accepted_reply_failed"),
      ),
    })),

  discard: (id) =>
    set((state) => ({ ops: state.ops.filter((op) => op.id !== id) })),

  reset: () =>
    set({ text: "", revision: 0, gen: 0, shownConversation: null, ops: [] }),
}));

// A connection that drops, or a daemon replaced under the window, ends the
// generation: nothing sent before it goes back into a box after it.
subscribeConnection((info) => {
  if (info === null) useDraft.setState((state) => ({ gen: state.gen + 1 }));
});
subscribeInstanceChange(() => {
  useDraft.setState((state) => ({ gen: state.gen + 1 }));
});

/** Where the window's box is now. */
export function currentOrigin(): SendOrigin {
  const state = useDraft.getState();
  return {
    gen: state.gen,
    root: useStoreScope.getState().root,
    conv: useSessionSelection.getState().selectedId ?? state.shownConversation,
  };
}

/**
 * Whether a send made at `origin` is shown `here`. A verified origin is shown
 * wherever that store is verified again; one made before the store was known
 * only while its own generation lasts — after that it is isolated.
 */
export function showsAt(origin: SendOrigin, here: SendOrigin): boolean {
  if (origin.conv !== here.conv) return false;
  if (origin.root !== null) return here.root === origin.root;
  return origin.gen === here.gen;
}

/**
 * Whether a send's text may go back into the box `here`: the same generation
 * and conversation, and the same store (or the store verified since, in that
 * same generation).
 */
export function canRefill(origin: SendOrigin, here: SendOrigin): boolean {
  return (
    origin.gen === here.gen &&
    origin.conv === here.conv &&
    (origin.root === null || origin.root === here.root)
  );
}
