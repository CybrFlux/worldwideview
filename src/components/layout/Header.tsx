"use client";

/**
 * @file Header.tsx
 * @description Primary application header. Acts as a thin orchestrator that
 * shares session/sign-out state and delegates rendering to the desktop or
 * mobile header layout. Kept as the stable public entry point so consumers
 * (e.g. AppShell) import from `@/components/layout/Header`.
 * @module src/components/layout
 */

import { useEffect, useState } from "react";
import { isDemo, DEMO_ADMIN_ROLE } from "@/core/edition";
import { useIsMobile } from "@/core/hooks/useIsMobile";
import { authClient } from "@/lib/auth-client";
import { HeaderDesktop } from "./header/HeaderDesktop";
import { HeaderMobile } from "./header/HeaderMobile";
import "./timeSelect.css";

/**
 * @component Header
 * @description The main navigation and control bar of the application.
 * Resolves the responsive layout and provides shared demo-admin and sign-out
 * behavior to whichever layout renders.
 *
 * @example
 * ```tsx
 * <Header />
 * ```
 */
export function Header() {
    const isMobile = useIsMobile();
    const [isDemoAdmin, setIsDemoAdmin] = useState(false);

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

    if (isMobile) {
        return <HeaderMobile isDemoAdmin={isDemoAdmin} onSignOut={handleSignOut} />;
    }

    return <HeaderDesktop isDemoAdmin={isDemoAdmin} onSignOut={handleSignOut} />;
}
