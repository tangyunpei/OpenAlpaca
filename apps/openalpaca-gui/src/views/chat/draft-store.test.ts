import { beforeEach, describe, expect, it } from "vitest";

import { resetConnection } from "@/lib/connection";

import { canRefill, showsAt, useDraft, type SendOrigin } from "./draft-store";

beforeEach(() => {
  useDraft.getState().reset();
});

describe("the draft's revision (N-GUI-2)", () => {
  it("gives a send's text back once, and only into a box nothing touched", () => {
    const draft = useDraft.getState();
    draft.setText("hello");
    const postClearRev = draft.take();
    expect(useDraft.getState().text).toBe("");

    expect(useDraft.getState().restoreIfUntouched("hello", postClearRev)).toBe(
      true,
    );
    expect(useDraft.getState().text).toBe("hello");
    // A duplicate answer finds the box changed by the first one.
    expect(useDraft.getState().restoreIfUntouched("hello", postClearRev)).toBe(
      false,
    );
  });

  it("lets newer typing or a changed chip win", () => {
    for (const change of [
      () => useDraft.getState().setText("newer"),
      () => useDraft.getState().touch(),
    ]) {
      useDraft.getState().reset();
      useDraft.getState().setText("hello");
      const postClearRev = useDraft.getState().take();
      change();
      const before = useDraft.getState().text;
      expect(
        useDraft.getState().restoreIfUntouched("hello", postClearRev),
      ).toBe(false);
      expect(useDraft.getState().text).toBe(before);
    }
  });

  it("ends the generation when the connection drops", () => {
    const before = useDraft.getState().gen;
    resetConnection();
    expect(useDraft.getState().gen).toBe(before + 1);
  });
});

describe("a send's origin (N-GUI-2)", () => {
  const at = (gen: number, root: string | null, conv: string | null) =>
    ({ gen, root, conv }) satisfies SendOrigin;

  it("puts text back only in the same generation, store and conversation", () => {
    expect(canRefill(at(1, "/s", "c"), at(1, "/s", "c"))).toBe(true);
    expect(canRefill(at(1, "/s", "c"), at(2, "/s", "c"))).toBe(false);
    expect(canRefill(at(1, "/s", "c"), at(1, "/s", "d"))).toBe(false);
    expect(canRefill(at(1, "/s", "c"), at(1, "/t", "c"))).toBe(false);
    expect(canRefill(at(1, "/s", null), at(1, "/s", "c"))).toBe(false);
    // Made before the store was known, verified since in that generation.
    expect(canRefill(at(1, null, "c"), at(1, "/s", "c"))).toBe(true);
  });

  it("shows a verified origin wherever its store is verified again, and an unverified one only in its own generation", () => {
    expect(showsAt(at(1, "/s", "c"), at(2, "/s", "c"))).toBe(true);
    expect(showsAt(at(1, "/s", "c"), at(2, "/t", "c"))).toBe(false);
    expect(showsAt(at(1, "/s", "c"), at(1, "/s", "d"))).toBe(false);
    expect(showsAt(at(1, null, "c"), at(1, "/s", "c"))).toBe(true);
    expect(showsAt(at(1, null, "c"), at(2, null, "c"))).toBe(false);
    expect(showsAt(at(1, null, "c"), at(2, "/s", "c"))).toBe(false);
  });

  it("clears the earlier status lines at a new send from the same place, and keeps the copies", () => {
    const here = at(0, "/s", "c");
    const elsewhere = at(0, "/s", "d");
    const store = useDraft.getState();
    store.record({
      origin: here,
      failure: "refused",
      line: "a",
      text: "",
      files: [],
    });
    store.record({
      origin: here,
      failure: "refused",
      line: "b",
      text: "kept",
      files: [],
    });
    store.record({
      origin: here,
      failure: "unknown",
      line: "c",
      text: "copy",
      files: [],
    });
    store.record({
      origin: here,
      failure: "accepted_reply_failed",
      line: "d",
      text: "",
      files: [],
    });
    store.record({
      origin: elsewhere,
      failure: "refused",
      line: "e",
      text: "",
      files: [],
    });

    useDraft.getState().clearLinesAt(here);
    expect(useDraft.getState().ops.map((op) => op.line)).toEqual([
      "b",
      "c",
      "e",
    ]);
  });
});
