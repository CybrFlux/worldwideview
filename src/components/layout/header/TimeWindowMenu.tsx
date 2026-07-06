"use client";

/**
 * @file TimeWindowMenu.tsx
 * @description Time-window selection dropdown for the desktop header. Extracted
 * from Header.tsx; owns the anchored trigger plus the floating list of windows
 * and wires selection through to the plugin manager and analytics.
 * @module src/components/layout/header
 */

import { useStore } from "@/core/state/store";
import { pluginManager } from "@/core/plugins/PluginManager";
import { trackEvent } from "@/lib/analytics";
import { useAnchoredDropdown } from "./useAnchoredDropdown";
import "./header.css";

/** Selectable time windows, in ascending duration order. */
export const TIME_WINDOWS = ["1h", "6h", "24h", "48h", "7d"] as const;

/**
 * @component TimeWindowMenu
 * @description Renders the time-window trigger button and its anchored dropdown.
 */
export function TimeWindowMenu() {
    const timeWindow = useStore((s) => s.timeWindow);
    const setTimeWindow = useStore((s) => s.setTimeWindow);
    const {
 isOpen, position, triggerRef, menuRef, toggle, close
} = useAnchoredDropdown<HTMLButtonElement>();

    return (
      <>
        <div style={{ position: "relative", flexShrink: 0 }}>
          <button
            ref={triggerRef}
            className="btn btn--glow header-menu__trigger"
            type="button"
            onClick={toggle}
            title="Time Window"
            aria-haspopup="menu"
            aria-expanded={isOpen}
          >
            {timeWindow}
            <svg
              width="10"
              height="10"
              viewBox="0 0 10 10"
              className={`header-menu__chevron ${isOpen ? "header-menu__chevron--open" : ""}`}
            >
              <path d="M1 3 L5 7 L9 3" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
        {isOpen && (
          <div ref={menuRef} className="dropdown-menu" role="menu" style={{ top: position.top, right: position.right - 2 }}>
            {TIME_WINDOWS.map((tw) => (
              <button
                type="button"
                key={tw}
                role="menuitemradio"
                aria-checked={tw === timeWindow}
                className={`dropdown-option dropdown-option--plain ${tw === timeWindow ? "active" : ""}`}
                onClick={() => {
                    setTimeWindow(tw);
                    const range = useStore.getState().timeRange;
                    pluginManager.updateTimeRange(range);
                    trackEvent("time-window-change", { window: tw });
                    close();
                }}
              >
                {tw}
              </button>
            ))}
          </div>
        )}
      </>
    );
}
