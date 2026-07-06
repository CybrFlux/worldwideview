"use client";

/**
 * @file HeaderMobile.tsx
 * @description Compact header layout for narrow viewports: branding, a centered
 * persistent search bar, theme menu, and sign-out. Extracted from Header.tsx.
 * @module src/components/layout/header
 */

import Image from "next/image";
import { LogOut } from "lucide-react";
import { isDemo } from "@/core/edition";
import { SearchBar } from "../SearchBar";
import { ThemeMenu } from "./ThemeMenu";

const HUB_URL = process.env.NEXT_PUBLIC_HUB_URL ?? "https://worldwideview.dev";

interface HeaderMobileProps {
    /** Whether the current session is a demo administrator. */
    isDemoAdmin: boolean;
    /** Sign-out handler shared with the desktop header. */
    onSignOut: () => void;
}

/**
 * @component HeaderMobile
 * @description The mobile presentation of the application header.
 */
export function HeaderMobile({ isDemoAdmin, onSignOut }: HeaderMobileProps) {
    return (
      <header className="header header--mobile glass-panel">
        <div className="header__brand">
          <a
            href={HUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            style={{
 display: "flex", alignItems: "center", gap: "8px", textDecoration: "none", color: "inherit"
}}
          >
            <Image src="/logo/logo-icon.svg" alt="Logo" width={20} height={20} style={{ objectFit: "contain" }} />
            <div className="header__logo header__logo--compact">WWV</div>
          </a>
          <span className="alpha-badge">ALPHA</span>
          {isDemoAdmin && <span className="alpha-badge" style={{ background: "var(--accent-orange, #f59e0b)" }}>ADMIN</span>}
        </div>

        <div className="header__search-center">
          <SearchBar />
        </div>

        <div className="header__actions" style={{ display: "flex", gap: "8px", alignItems: "center" }}>
          <ThemeMenu variant="mobile" />
          {!isDemo && (
            <button
              type="button"
              onClick={onSignOut}
              title="Sign Out"
              style={{
                display: "flex",
                alignItems: "center",
                padding: "6px",
                background: "transparent",
                border: "none",
                color: "var(--text-secondary)",
                gap: "4px",
                cursor: "pointer",
              }}
            >
              <LogOut size={16} />
            </button>
          )}
          <div className="status-badge">
            <span className="status-badge__dot" />
            LIVE
          </div>
        </div>
      </header>
    );
}
