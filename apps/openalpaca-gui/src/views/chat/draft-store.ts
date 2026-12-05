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
 * `revision` counts every change to the text.
 */

import { create } from "zustand";

export interface DraftState {
  text: string;
  revision: number;
  /** The person's own edit (or a steer/queue path's, as before). */
  setText: (value: string) => void;
  /** Tests, and a fresh window. */
  reset: () => void;
}

export const useDraft = create<DraftState>((set) => ({
  text: "",
  revision: 0,

  setText: (value) =>
    set((state) =>
      state.text === value
        ? state
        : { text: value, revision: state.revision + 1 },
    ),

  reset: () => set({ text: "", revision: 0 }),
}));
