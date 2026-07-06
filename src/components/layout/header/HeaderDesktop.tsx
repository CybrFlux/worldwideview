"use client";

/**
 * @file HeaderDesktop.tsx
 * @description Full-width header layout for desktop viewports: branding, search,
 * region presets, keys access, theme + time-window menus, and sign-out.
 * Extracted from Header.tsx.
 * @module src/components/layout/header
 */

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Key, LogOut } from "lucide-react";
import { isDemo } from "@/core/edition";
import { SearchBar } from "../SearchBar";
import { ThemeMenu } from "./ThemeMenu";
import { TimeWindowMenu } from "./TimeWindowMenu";
import { RegionPresets } from "./RegionPresets";
import { KeysAccessModal } from "./KeysAccessModal";

const HUB_URL = process.env.NEXT_PUBLIC_HUB_URL ?? "https://worldwideview.dev";

const DIVIDER_STYLE = {
    width: 1, height: 20, background: "var(--border-subtle)", flexShrink: 0,
} as const;

interface HeaderDesktopProps {
    /** Whether the current session is a demo administrator. */
    isDemoAdmin: boolean;
    /** Sign-out handler shared with the mobile header. */
    onSignOut: () => void;
}

/**
 * @component HeaderDesktop
 * @description The desktop presentation of the application header.
 */
export function HeaderDesktop({ isDemoAdmin, onSignOut }: HeaderDesktopProps) {
    const scrollContainerRef = useRef<HTMLDivElement>(null);
    const [showApiKeys, setShowApiKeys] = useState(false);

    useEffect(() => {
        const el = scrollContainerRef.current;
        if (!el) return;

        const handleWheel = (e: WheelEvent) => {
            if (e.deltaY !== 0) {
                e.preventDefault();
                el.scrollLeft += e.deltaY;
            }
        };

        el.addEventListener("wheel", handleWheel, { passive: false });
        return () => el.removeEventListener("wheel", handleWheel);
    }, []);

    return (
      <>
        <header className="header glass-panel">
          <div className="header__brand">
            <a href={HUB_URL} target="_blank" rel="noopener noreferrer" style={{ textDecoration: "none", color: "inherit", cursor: "pointer" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <Image src="/logo/logo-icon.svg" alt="Logo" width={22} height={22} style={{ objectFit: "contain" }} />
                <div className="header__logo">WORLD WIDE VIEW</div>
                <span className="alpha-badge">ALPHA</span>
                {isDemoAdmin && <span className="alpha-badge" style={{ background: "var(--accent-orange, #f59e0b)" }}>ADMIN</span>}
              </div>
              <div className="header__subtitle">Geospatial Intelligence</div>
            </a>
            <div style={{ marginLeft: "var(--space-xl)" }}>
              <SearchBar />
            </div>
          </div>
          <div className="header__controls">
            <div className="header__controls-scroll" ref={scrollContainerRef}>
              <RegionPresets />
              <div style={DIVIDER_STYLE} />
              <button
                type="button"
                className="btn btn--glow"
                onClick={() => setShowApiKeys(true)}
                title="API Keys"
                style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "6px",
                        }}
              >
                <Key size={14} />
              </button>
              <ThemeMenu variant="desktop" />
              <div style={DIVIDER_STYLE} />
              <TimeWindowMenu />
            </div>
            <div style={DIVIDER_STYLE} />
            <div className="header__actions">
              {!isDemo && (
                <button
                  type="button"
                  onClick={onSignOut}
                  className="btn btn--glow"
                  title="Sign Out"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "6px",
                  }}
                >
                  <LogOut size={14} />
                  <span style={{ fontSize: "12px" }}>Sign Out</span>
                </button>
              )}
              <div className="status-badge">
                <span className="status-badge__dot" />
                LIVE
              </div>
            </div>
          </div>
        </header>
        {showApiKeys && <KeysAccessModal onClose={() => setShowApiKeys(false)} />}
      </>
    );
}
