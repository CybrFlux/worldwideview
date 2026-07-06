"use client";

/**
 * @file ThemeMenu.tsx
 * @description Theme selection dropdown used in both the desktop and mobile
 * headers. Extracted from Header.tsx; renders the anchored trigger button plus
 * the floating menu of available themes.
 * @module src/components/layout/header
 */

import { Sun, Moon, Monitor, Crosshair } from "lucide-react";
import type { ComponentType } from "react";
import { useStore } from "@/core/state/store";
import { useAnchoredDropdown } from "./useAnchoredDropdown";
import "./header.css";

/** Available application themes with their trigger icons. */
export const THEMES = [
    { id: "dark", label: "Dark", icon: Moon },
    { id: "black", label: "Black", icon: Moon },
    { id: "light", label: "Light", icon: Sun },
    { id: "legacy", label: "Legacy", icon: Monitor },
    { id: "tactical", label: "Tactical", icon: Crosshair },
] as const;

type ThemeId = (typeof THEMES)[number]["id"];

const THEME_ICONS: Record<ThemeId, ComponentType<{ size?: number }>> = {
    dark: Moon,
    black: Moon,
    light: Sun,
    legacy: Monitor,
    tactical: Crosshair,
};

interface ThemeMenuProps {
    /** `desktop` uses the standard glow button; `mobile` uses the bare icon button. */
    variant?: "desktop" | "mobile";
}

/**
 * @component ThemeMenu
 * @description Renders the theme picker trigger and its anchored dropdown.
 */
export function ThemeMenu({ variant = "desktop" }: ThemeMenuProps) {
    const theme = useStore((s) => s.theme);
    const setTheme = useStore((s) => s.setTheme);
    const {
 isOpen, position, triggerRef, menuRef, toggle, close
} = useAnchoredDropdown<HTMLButtonElement>();

    const iconSize = variant === "mobile" ? 16 : 14;
    const ActiveIcon = THEME_ICONS[theme as ThemeId] ?? Moon;
    const triggerClass = variant === "mobile"
        ? "btn btn--glow header-menu__trigger header-menu__trigger--bare"
        : "btn btn--glow header-menu__trigger";

    return (
      <>
        <div style={{ position: "relative", flexShrink: 0 }}>
          <button
            ref={triggerRef}
            className={triggerClass}
            type="button"
            onClick={toggle}
            title="Theme Selection"
            aria-haspopup="menu"
            aria-expanded={isOpen}
          >
            <ActiveIcon size={iconSize} />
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
            {THEMES.map((th) => {
                const Icon = th.icon;
                return (
                  <button
                    type="button"
                    key={th.id}
                    role="menuitemradio"
                    aria-checked={th.id === theme}
                    className={`dropdown-option dropdown-option--with-icon ${th.id === theme ? "active" : ""}`}
                    onClick={() => {
                        setTheme(th.id);
                        close();
                    }}
                  >
                    <Icon size={14} />
                    {th.label}
                  </button>
                );
            })}
          </div>
        )}
      </>
    );
}
