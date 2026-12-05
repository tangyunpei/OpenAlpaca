import { beforeEach, describe, expect, it } from "vitest";

import { PROJECT_STORAGE_KEY } from "./project";
import { scopedKey, useStoreScope } from "./store-scope";
import { PINS_STORAGE_KEY } from "./ui";

beforeEach(() => {
  useStoreScope.setState({ root: null, phase: "pending", message: null });
});

describe("the served store's scope (N-GUI-1)", () => {
  it("names each scoped value by its base name and the store's root", () => {
    const keys = [
      scopedKey(PROJECT_STORAGE_KEY, "/stores/a"),
      scopedKey(PROJECT_STORAGE_KEY, "/stores/b"),
      scopedKey(PINS_STORAGE_KEY, "/stores/a"),
      scopedKey(PINS_STORAGE_KEY, "/stores/b"),
    ];
    expect(keys).toEqual([
      "oa-project:/stores/a",
      "oa-project:/stores/b",
      "oa-pins:/stores/a",
      "oa-pins:/stores/b",
    ]);
    expect(new Set(keys).size).toBe(4);
    // Nothing is keyed while the store is not yet known.
    expect(useStoreScope.getState().phase).toBe("pending");
    expect(useStoreScope.getState().root).toBeNull();
  });

  it("restores or fails only while the store is not yet known, and says whether a restore applied", () => {
    const scope = () => useStoreScope.getState();
    scope().fail("boom");
    expect(scope()).toMatchObject({ phase: "failed", message: "boom" });
    scope().fail("again");
    expect(scope()).toMatchObject({ phase: "failed", message: "again" });

    expect(scope().restore("/stores/a")).toBe(true);
    expect(scope()).toMatchObject({
      phase: "restored",
      root: "/stores/a",
      message: null,
    });

    expect(scope().restore("/stores/b")).toBe(false);
    scope().fail("late");
    expect(scope()).toMatchObject({
      phase: "restored",
      root: "/stores/a",
      message: null,
    });
  });
});
