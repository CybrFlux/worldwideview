"use client";

/**
 * @file useAnchoredDropdown.ts
 * @description Shared hook that powers header dropdown menus. Generalizes the
 * repeated anchor-position / toggle / outside-click / Escape pattern that was
 * duplicated across the theme and time-window menus in Header.tsx.
 * @module src/components/layout/header
 */

import { useCallback, useEffect, useRef, useState } from "react";

/** Fixed-position coordinates (relative to the viewport) for an anchored menu. */
export interface AnchorPosition {
    top: number;
    right: number;
}

/** Gap in pixels between the trigger button and the menu it anchors. */
const ANCHOR_GAP = 8;
/** Horizontal offset applied to align the menu edge with the trigger. */
const ANCHOR_EDGE_OFFSET = 2;

export interface UseAnchoredDropdownResult<T extends HTMLElement> {
    /** Whether the menu is currently open. */
    isOpen: boolean;
    /** Computed viewport position for the floating menu. */
    position: AnchorPosition;
    /** Ref to attach to the trigger button that anchors the menu. */
    triggerRef: React.RefObject<T | null>;
    /**
     * Ref to attach to the floating menu element. The menu renders as a sibling
     * of the trigger (not a child), so the outside-click handler must know about
     * it — otherwise a mousedown on a menu option counts as "outside", closing
     * the menu before the option's click can fire.
     */
    menuRef: React.RefObject<HTMLDivElement | null>;
    /** Toggle the menu, recomputing the anchor position when opening. */
    toggle: () => void;
    /** Imperatively close the menu. */
    close: () => void;
}

/**
 * @hook useAnchoredDropdown
 * @description Manages open state and viewport anchoring for a floating dropdown
 * positioned relative to a trigger button. Closes on outside-click and on the
 * Escape key so every header menu behaves consistently.
 *
 * @example
 * ```tsx
 * const menu = useAnchoredDropdown<HTMLButtonElement>();
 * <button ref={menu.triggerRef} onClick={menu.toggle} />
 * {menu.isOpen && <div style={{ top: menu.position.top, right: menu.position.right }} />}
 * ```
 */
export function useAnchoredDropdown<T extends HTMLElement = HTMLButtonElement>(): UseAnchoredDropdownResult<T> {
    const [isOpen, setIsOpen] = useState(false);
    const [position, setPosition] = useState<AnchorPosition>({ top: 0, right: 0 });
    const triggerRef = useRef<T | null>(null);
    const menuRef = useRef<HTMLDivElement | null>(null);

    const close = useCallback(() => setIsOpen(false), []);

    const toggle = useCallback(() => {
        setIsOpen((open) => {
            if (!open && triggerRef.current) {
                const rect = triggerRef.current.getBoundingClientRect();
                setPosition({
                    top: rect.bottom + ANCHOR_GAP,
                    right: window.innerWidth - (rect.right + ANCHOR_EDGE_OFFSET),
                });
            }
            return !open;
        });
    }, []);

    useEffect(() => {
        if (!isOpen) return;

        const handlePointerDown = (event: MouseEvent) => {
            const target = event.target as Node;
            // Ignore clicks on the trigger (toggle handles it) and anywhere inside
            // the menu (so selecting an option doesn't close it before onClick).
            if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) return;
            setIsOpen(false);
        };
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") setIsOpen(false);
        };

        document.addEventListener("mousedown", handlePointerDown);
        document.addEventListener("keydown", handleKeyDown);
        return () => {
            document.removeEventListener("mousedown", handlePointerDown);
            document.removeEventListener("keydown", handleKeyDown);
        };
    }, [isOpen]);

    return {
        isOpen, position, triggerRef, menuRef, toggle, close
    };
}
