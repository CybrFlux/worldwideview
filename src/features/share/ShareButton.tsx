"use client";

/**
 * @file ShareButton.tsx
 * @description Glass-HUD button that captures the current globe view into a
 * shareable `#v=` link and copies it to the clipboard. On success it flashes an
 * inline "Copied!" affordance (mirroring the app's existing CopyField idiom); on
 * failure it surfaces the shared error toast.
 *
 * Mounts as a sibling of the other Header controls using the same
 * `btn btn--glow` class, so it inherits the Glassmorphism Pro Max styling with
 * zero new CSS. It is self-contained — the parent only renders `<ShareButton />`.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { Share2, Check } from "lucide-react";
import { useStore } from "@/core/state/store";
import { useViewLink } from "./useViewLink";

/** How long the inline "Copied!" confirmation stays visible. */
const COPIED_RESET_MS = 1600;
/** Success accent, matching the green used by the existing CopyField. */
const SUCCESS_COLOR = "#22c55e";

/**
 * @component ShareButton
 * @description Renders the "Share view" HUD control. Clicking captures the
 * current camera/layers/filters/timeline into a WWVDocument, encodes it into a
 * clipboard-ready link, and confirms inline.
 */
export function ShareButton() {
    const { createShareLink } = useViewLink({ applyOnMount: false });
    const showErrorToast = useStore((state) => state.showErrorToast);
    const [copied, setCopied] = useState(false);
    const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(
        () => () => {
            if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
        },
        []
    );

    const handleShare = useCallback(async () => {
        const result = await createShareLink();
        if (!result.ok) {
            showErrorToast("Could not create a share link. Please try again.");
            return;
        }
        if (!result.copied) {
            showErrorToast("Share link created, but copying to the clipboard was blocked.");
            return;
        }
        setCopied(true);
        if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
        resetTimerRef.current = setTimeout(() => setCopied(false), COPIED_RESET_MS);
    }, [createShareLink, showErrorToast]);

    return (
      <button
        type="button"
        className="btn btn--glow"
        onClick={handleShare}
        title={copied ? "Link copied to clipboard" : "Share this view"}
        aria-label="Share this view"
        style={{
            display: "flex",
            alignItems: "center",
            gap: "6px",
            color: copied ? SUCCESS_COLOR : undefined,
        }}
      >
        {copied ? <Check size={14} /> : <Share2 size={14} />}
      </button>
    );
}
