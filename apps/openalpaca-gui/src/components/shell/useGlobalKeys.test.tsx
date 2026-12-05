import { fireEvent, render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useUiStore } from "@/stores/ui";

import { useGlobalKeys, type GlobalKeyOptions } from "./useGlobalKeys";

function Harness(props: GlobalKeyOptions) {
  useGlobalKeys(props);
  return null;
}

const initial = useUiStore.getState();

beforeEach(() => {
  useUiStore.setState({
    ...initial,
    view: "chat",
    paletteOpen: false,
    pickerOpen: false,
    panelArtifactId: null,
    workOpen: true,
  });
});

describe("useGlobalKeys", () => {
  it("toggles the palette on ⌘K and again on ⌘K (§4.5)", () => {
    render(<Harness />);

    fireEvent.keyDown(window, { key: "k", metaKey: true });
    expect(useUiStore.getState().paletteOpen).toBe(true);

    fireEvent.keyDown(window, { key: "k", metaKey: true });
    expect(useUiStore.getState().paletteOpen).toBe(false);
  });

  it("accepts Ctrl+K and an uppercase K", () => {
    render(<Harness />);
    fireEvent.keyDown(window, { key: "K", ctrlKey: true });
    expect(useUiStore.getState().paletteOpen).toBe(true);
  });

  it("walks the Escape ladder in order: palette → picker → panel → deny", () => {
    const onDeny = vi.fn();
    render(<Harness blocked requestId="req-1" onDeny={onDeny} />);

    useUiStore.setState({
      paletteOpen: true,
      pickerOpen: true,
      panelArtifactId: "findings",
      workOpen: false,
    });

    fireEvent.keyDown(window, { key: "Escape" });
    let state = useUiStore.getState();
    expect(state.paletteOpen).toBe(false);
    expect(state.pickerOpen).toBe(true);
    expect(onDeny).not.toHaveBeenCalled();

    fireEvent.keyDown(window, { key: "Escape" });
    state = useUiStore.getState();
    expect(state.pickerOpen).toBe(false);
    expect(state.panelArtifactId).toBe("findings");

    fireEvent.keyDown(window, { key: "Escape" });
    state = useUiStore.getState();
    // The panel rung hands the aside back to the Work pane.
    expect(state.panelArtifactId).toBeNull();
    expect(state.workOpen).toBe(true);
    expect(onDeny).not.toHaveBeenCalled();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(onDeny).toHaveBeenCalledTimes(1);
  });

  it("does nothing on Escape when nothing is open and nothing is blocked", () => {
    const onDeny = vi.fn();
    render(<Harness onDeny={onDeny} />);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onDeny).not.toHaveBeenCalled();
  });

  it("denies the request pending at the keydown, and nothing without one", () => {
    const onDeny = vi.fn();
    const { rerender } = render(<Harness blocked onDeny={onDeny} />);

    // No request id known: the rung is bound to nothing, so it denies nothing.
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onDeny).not.toHaveBeenCalled();

    rerender(<Harness blocked requestId="req-1" onDeny={onDeny} />);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onDeny).toHaveBeenCalledOnce();
    expect(onDeny).toHaveBeenLastCalledWith("req-1");

    rerender(<Harness blocked requestId="req-2" onDeny={onDeny} />);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onDeny).toHaveBeenCalledTimes(2);
    expect(onDeny).toHaveBeenLastCalledWith("req-2");
  });

  it("takes one rung per fresh press: a held Escape's repeats run none", () => {
    const onDeny = vi.fn();
    render(<Harness blocked requestId="req-1" onDeny={onDeny} />);
    useUiStore.setState({
      paletteOpen: true,
      panelArtifactId: "findings",
      workOpen: false,
    });

    fireEvent.keyDown(window, { key: "Escape", repeat: true });
    expect(useUiStore.getState().paletteOpen).toBe(true);
    expect(useUiStore.getState().panelArtifactId).toBe("findings");
    expect(onDeny).not.toHaveBeenCalled();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(useUiStore.getState().paletteOpen).toBe(false);
    expect(useUiStore.getState().panelArtifactId).toBe("findings");

    fireEvent.keyDown(window, { key: "Escape", repeat: true });
    fireEvent.keyDown(window, { key: "Escape", repeat: true });
    expect(useUiStore.getState().panelArtifactId).toBe("findings");
    expect(onDeny).not.toHaveBeenCalled();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(useUiStore.getState().panelArtifactId).toBeNull();
    expect(useUiStore.getState().workOpen).toBe(true);

    fireEvent.keyDown(window, { key: "Escape", repeat: true });
    expect(onDeny).not.toHaveBeenCalled();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(onDeny).toHaveBeenCalledOnce();
    expect(onDeny).toHaveBeenLastCalledWith("req-1");
  });

  it("leaves an input method's Escape to it", () => {
    const onDeny = vi.fn();
    render(<Harness blocked requestId="req-1" onDeny={onDeny} />);
    useUiStore.setState({ paletteOpen: true });

    fireEvent.keyDown(window, { key: "Escape", isComposing: true });
    expect(useUiStore.getState().paletteOpen).toBe(true);
    fireEvent.keyDown(window, { key: "Escape", keyCode: 229 });
    expect(useUiStore.getState().paletteOpen).toBe(true);

    useUiStore.setState({ paletteOpen: false });
    // `fireEvent` returns false when a listener called `preventDefault()`.
    expect(
      fireEvent.keyDown(window, { key: "Escape", isComposing: true }),
    ).toBe(true);
    expect(fireEvent.keyDown(window, { key: "Escape", keyCode: 229 })).toBe(
      true,
    );
    expect(onDeny).not.toHaveBeenCalled();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(onDeny).toHaveBeenCalledOnce();
  });

  it("never claims Enter: the window leaves it to the focused control", () => {
    const { rerender } = render(<Harness />);

    // `fireEvent` returns false when a listener called `preventDefault()`.
    expect(fireEvent.keyDown(window, { key: "Enter" })).toBe(true);

    // Not while blocked either: Enter approves only from a focused Approve.
    rerender(<Harness blocked onDeny={vi.fn()} />);
    expect(fireEvent.keyDown(window, { key: "Enter" })).toBe(true);
    expect(fireEvent.keyDown(window, { key: "Enter", shiftKey: true })).toBe(
      true,
    );

    useUiStore.setState({ paletteOpen: true });
    expect(fireEvent.keyDown(window, { key: "Enter" })).toBe(true);

    useUiStore.setState({ paletteOpen: false, view: "work" });
    expect(fireEvent.keyDown(window, { key: "Enter" })).toBe(true);
  });

  it("leaves Enter alone inside a text field", () => {
    render(
      <>
        <Harness blocked />
        <input aria-label="query" />
      </>,
    );
    const input = document.querySelector("input");
    expect(fireEvent.keyDown(input as Element, { key: "Enter" })).toBe(true);
  });

  /**
   * The Deny button is a plain, Tab-reachable `<button>` with no key handler
   * of its own: the browser's own Enter-activates-a-focused-button is what
   * clicks it. A window binding's `preventDefault()` suppresses exactly that,
   * so before the old guard Tab-to-Deny + Enter ran the approval — the inverse
   * of what was pressed. jsdom cannot dispatch the synthesized click, so what
   * is asserted is the half this hook owns: it keeps its hands off. Since
   * N-GUI-3 the window has no Enter binding at all.
   */
  it("leaves Enter alone on a focused button, link or summary", () => {
    render(
      <>
        <Harness blocked />
        <button type="button">Deny</button>
        <a href="#deny">Deny</a>
        <span role="button" tabIndex={0}>
          Deny
        </span>
        <details>
          <summary>More</summary>
        </details>
      </>,
    );

    for (const selector of [
      "button",
      "a[href]",
      '[role="button"]',
      "summary",
    ]) {
      const control = document.querySelector(selector);
      expect(control).not.toBeNull();
      expect(fireEvent.keyDown(control as Element, { key: "Enter" })).toBe(
        true,
      );
    }

    // Nor is Enter claimed anywhere that is not a control.
    expect(fireEvent.keyDown(window, { key: "Enter" })).toBe(true);
  });

  it("removes its listener on unmount", () => {
    const { unmount } = render(<Harness />);
    unmount();
    fireEvent.keyDown(window, { key: "k", metaKey: true });
    expect(useUiStore.getState().paletteOpen).toBe(false);
  });
});
