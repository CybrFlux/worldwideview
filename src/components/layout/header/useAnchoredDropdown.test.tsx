/**
 * Regression tests for useAnchoredDropdown.
 *
 * The menu renders as a sibling of the trigger, so the outside-click handler
 * must treat clicks inside the menu as "inside" — otherwise a mousedown on an
 * option closes the menu before the option's click can fire.
 */
import { describe, it, expect, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { useAnchoredDropdown } from "./useAnchoredDropdown";

function Harness() {
    const { isOpen, triggerRef, menuRef, toggle, close } = useAnchoredDropdown<HTMLButtonElement>();
    return (
        <div>
            <button ref={triggerRef} onClick={toggle} data-testid="trigger">
                open
            </button>
            {isOpen && (
                <div ref={menuRef} role="menu" data-testid="menu">
                    <button data-testid="option" onClick={close}>
                        option
                    </button>
                </div>
            )}
            <button data-testid="outside">outside</button>
        </div>
    );
}

describe("useAnchoredDropdown", () => {
    afterEach(cleanup);

    it("opens and closes via the trigger", () => {
        render(<Harness />);
        expect(screen.queryByTestId("menu")).toBeNull();
        fireEvent.click(screen.getByTestId("trigger"));
        expect(screen.getByTestId("menu")).toBeTruthy();
    });

    it("stays open when a menu option receives mousedown (before its click fires)", () => {
        render(<Harness />);
        fireEvent.click(screen.getByTestId("trigger"));
        const option = screen.getByTestId("option");
        // The document-level mousedown handler runs before the option's click.
        fireEvent.mouseDown(option);
        expect(screen.getByTestId("menu")).toBeTruthy();
    });

    it("closes on mousedown outside the trigger and menu", () => {
        render(<Harness />);
        fireEvent.click(screen.getByTestId("trigger"));
        expect(screen.getByTestId("menu")).toBeTruthy();
        fireEvent.mouseDown(screen.getByTestId("outside"));
        expect(screen.queryByTestId("menu")).toBeNull();
    });

    it("closes on Escape", () => {
        render(<Harness />);
        fireEvent.click(screen.getByTestId("trigger"));
        fireEvent.keyDown(document, { key: "Escape" });
        expect(screen.queryByTestId("menu")).toBeNull();
    });
});
