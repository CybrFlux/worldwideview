"use client";

/**
 * @file useViewLink.ts
 * @description React hook wiring the view-link codec to the running app:
 *  - on mount, if the URL carries a `#v=` fragment, decode it and apply the
 *    document to the globe (camera + layers + filters + timeline);
 *  - exposes `createShareLink()` which captures the current state, encodes it,
 *    writes the `#v=` link to the clipboard, and returns the full URL.
 *
 * Analogy: opening a link with a `#v=` fragment is like walking into a room and
 * finding the thermostat, lights, and blinds already set the way the sender left
 * them; `createShareLink` is snapping a photo of the current room settings and
 * copying a note that recreates them.
 *
 * The hook is deliberately thin — all logic lives in the pure codec/serialize
 * modules — so it stays trivially reasoned about and does not touch the render
 * loop (camera application goes through the same DataBus path as everything else).
 */

import { useCallback, useEffect, useRef } from "react";
import { captureDocument, applyDocument } from "@/core/document/serialize";
import { encodeViewLink, decodeViewLink } from "./encodeViewLink";

/** The fragment key that carries an encoded view-link, e.g. `#v=1d...`. */
export const VIEW_LINK_FRAGMENT_KEY = "v";

/** Result of a `createShareLink` attempt. */
export type CreateShareLinkResult =
    | { ok: true; url: string; copied: boolean }
    | { ok: false; error: string };

/**
 * Reads the current `#v=` payload from a location hash, if present.
 * @param hash - `window.location.hash` (leading `#` included), or empty.
 * @returns The encoded payload string, or `null` when no view-link is present.
 */
function readFragmentPayload(hash: string): string | null {
    if (!hash || hash.length < 2) return null;
    const withoutHash = hash.startsWith("#") ? hash.slice(1) : hash;
    // Support the fragment appearing among other `&`-joined fragment params.
    for (const part of withoutHash.split("&")) {
        if (part.startsWith(`${VIEW_LINK_FRAGMENT_KEY}=`)) {
            return part.slice(VIEW_LINK_FRAGMENT_KEY.length + 1);
        }
    }
    return null;
}

/** Options for {@link useViewLink}, primarily to inject seams for testing. */
export interface UseViewLinkOptions {
    /** When false, the mount-time decode/apply is skipped. Defaults to true. */
    applyOnMount?: boolean;
}

/** Public surface returned by {@link useViewLink}. */
export interface UseViewLinkApi {
    /**
     * Captures the current globe state, encodes it, copies the resulting `#v=`
     * URL to the clipboard, and returns the URL. Never throws — failures are
     * reported in the result's `error` field.
     */
    createShareLink: () => Promise<CreateShareLinkResult>;
}

/**
 * Wires view-link decoding on mount and exposes `createShareLink`.
 *
 * @param options - Optional behaviour/testing seams.
 */
export function useViewLink(options: UseViewLinkOptions = {}): UseViewLinkApi {
    const { applyOnMount = true } = options;
    // Guard so the mount-time apply runs exactly once even under StrictMode double-invoke.
    const appliedRef = useRef(false);

    useEffect(() => {
        if (!applyOnMount || appliedRef.current) return;
        if (typeof window === "undefined") return;
        appliedRef.current = true;

        const payload = readFragmentPayload(window.location.hash);
        if (!payload) return;

        let cancelled = false;
        void (async () => {
            const doc = await decodeViewLink(payload);
            if (!cancelled && doc) {
                applyDocument(doc);
            }
        })();

        return () => {
            cancelled = true;
        };
    }, [applyOnMount]);

    const createShareLink = useCallback(async (): Promise<CreateShareLinkResult> => {
        try {
            const doc = captureDocument();
            const encoded = await encodeViewLink(doc);
            const base =
                typeof window !== "undefined"
                    ? `${window.location.origin}${window.location.pathname}${window.location.search}`
                    : "";
            const url = `${base}#${VIEW_LINK_FRAGMENT_KEY}=${encoded}`;

            let copied = false;
            if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
                try {
                    await navigator.clipboard.writeText(url);
                    copied = true;
                } catch {
                    // Clipboard blocked (permissions/insecure context) — still return the URL.
                    copied = false;
                }
            }
            return { ok: true, url, copied };
        } catch (err) {
            return {
                ok: false,
                error: err instanceof Error ? err.message : "Failed to create share link",
            };
        }
    }, []);

    return { createShareLink };
}
