"use client";

/**
 * @file BrowseLink.tsx
 * @description Link that opens the external plugin marketplace, tagged with the
 * current instance origin. Extracted from PluginsTab.tsx.
 * @module src/components/panels/plugins
 */

import { ExternalLink } from "lucide-react";
import { trackEvent } from "@/lib/analytics";

const MARKETPLACE_BASE = process.env.NEXT_PUBLIC_MARKETPLACE_URL ?? "https://marketplace.worldwideview.dev";

/**
 * @component BrowseLink
 * @description Opens the marketplace in a new tab, passing the origin so the
 * marketplace can deep-link installs back to this instance.
 */
export function BrowseLink() {
    function handleClick(e: React.MouseEvent<HTMLAnchorElement>) {
        e.preventDefault();
        trackEvent("marketplace-browse-click");
        const url = `${MARKETPLACE_BASE}?from_instance=${encodeURIComponent(window.location.origin)}`;
        window.open(url, "_blank", "noopener,noreferrer");
    }
    return (
      <a
        href={MARKETPLACE_BASE}
        target="_blank"
        rel="noopener noreferrer"
        className="plugins-tab__browse"
        data-testid="browse-plugins-btn"
        onClick={handleClick}
      >
        <ExternalLink size={14} />
        Browse Plugins
      </a>
    );
}
