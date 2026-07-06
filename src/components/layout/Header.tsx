"use client";

/**
 * @file Header.tsx
 * @description Primary application header providing branding, search, region presets,
 * theme selection, and system-wide controls.
 * @module src/components/layout
 */

import { useEffect, useRef, useState } from "react";
import { dataBus } from "@/core/data/DataBus";
import {
 Globe, Key, LogOut
} from "lucide-react";
import { trackEvent } from "@/lib/analytics";
import { isDemo, DEMO_ADMIN_ROLE } from "@/core/edition";

import Image from "next/image";

const HUB_URL = process.env.NEXT_PUBLIC_HUB_URL ?? "https://worldwideview.dev"
import { useIsMobile } from "@/core/hooks/useIsMobile";
import { SearchBar } from "./SearchBar";
import { authClient } from "@/lib/auth-client";
import { ApiKeysTab } from "./ApiKeysTab";
import { PersonalApiKeysSection } from "./PersonalApiKeysSection";
import { ThemeMenu } from "./header/ThemeMenu";
import { TimeWindowMenu } from "./header/TimeWindowMenu";
import "./timeSelect.css";

const REGIONS = [
    { id: "global", label: "Global", icon: Globe },
    { id: "americas", label: "Americas", icon: Globe },
    { id: "europe", label: "Europe", icon: Globe },
    { id: "mena", label: "MENA", icon: Globe },
    { id: "asiaPacific", label: "Asia", icon: Globe },
    { id: "africa", label: "Africa", icon: Globe },
    { id: "oceania", label: "Oceania", icon: Globe },
    { id: "arctic", label: "Arctic", icon: Globe },
];

/**
 * @component Header
 * @description The main navigation and control bar of the application.
 * Handles responsive layout between mobile and desktop, including time windows,
 * theme selection, and region-based camera presets.
 *
 * @example
 * ```tsx
 * <Header />
 * ```
 */
export function Header() {
    const isMobile = useIsMobile();

    const scrollContainerRef = useRef<HTMLDivElement>(null);
    const [isDemoAdmin, setIsDemoAdmin] = useState(false);
    const [showApiKeys, setShowApiKeys] = useState(false);

    const handleSignOut = async () => {
        await authClient.signOut({
            fetchOptions: {
                onSuccess: () => {
                    window.location.href = "/login";
                },
            },
        });
    };

    useEffect(() => {
        if (!isDemo) return;
        fetch("/api/auth/session")
            .then((r) => r.json())
            .then((s) => setIsDemoAdmin(s?.user?.role === DEMO_ADMIN_ROLE))
            .catch(() => {});
    }, []);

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

    // Mobile: compact header with persistent centered search
    if (isMobile) {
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
                  onClick={handleSignOut}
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

    // Desktop: full header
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
              {REGIONS.map((r) => {
                        const Icon = r.icon;
                        return (
                          <button
                            type="button"
                            key={r.id}
                            className="btn btn--glow"
                            onClick={() => {
                                    dataBus.emit("cameraPreset", { presetId: r.id });
                                    trackEvent("region-select", { region: r.id });
                                }}
                            title={r.label}
                            style={{
 display: "flex", alignItems: "center", gap: "6px", flexShrink: 0
}}
                          >
                            <Icon size={14} />
                            {r.label}
                          </button>
                        );
                    })}
              <div style={{
 width: 1, height: 20, background: "var(--border-subtle)", flexShrink: 0
}}
              />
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
              <div style={{
 width: 1, height: 20, background: "var(--border-subtle)", flexShrink: 0
}}
              />
              <TimeWindowMenu />
            </div>
            <div style={{
 width: 1, height: 20, background: "var(--border-subtle)", flexShrink: 0
}}
            />
            <div className="header__actions">
              {!isDemo && (
                <button
                  type="button"
                  onClick={handleSignOut}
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
        {showApiKeys && (
          <div
            style={{
                                position: "fixed",
                                inset: 0,
                                background: "rgba(0,0,0,0.45)",
                                display: "flex",
                                alignItems: "flex-start",
                                justifyContent: "center",
                                paddingTop: "5vh",
                                paddingBottom: "5vh",
                                overflowY: "auto",
                                zIndex: 9999,
                            }}
            onClick={() => setShowApiKeys(false)}
          >
            <div
              className="glass-panel"
              onClick={(e) => e.stopPropagation()}
              style={{
                                    width: "min(700px, 90vw)",
                                    maxHeight: "80vh",
                                    overflowY: "auto",
                                    padding: "24px",
                                    borderRadius: "16px",
                                    margin: "20px",
                                }}
            >
              <div
                style={{
                                        display: "flex",
                                        justifyContent: "space-between",
                                        alignItems: "center",
                                        marginBottom: "16px",
                                    }}
              >
                <h2 style={{ margin: 0 }}>Keys &amp; Access</h2>

                <button
                  type="button"
                  className="btn"
                  onClick={() => setShowApiKeys(false)}
                >
                  Close
                </button>
              </div>

              <ApiKeysTab />
              {!isDemo && (
                <>
                  <hr style={{ border: "none", borderTop: "1px solid var(--border-subtle)", margin: "var(--space-lg) 0" }} />
                  <PersonalApiKeysSection />
                </>
              )}
            </div>
          </div>
                    )}
      </>
    );
}
