"use client";

/**
 * @file RegionPresets.tsx
 * @description Horizontal row of camera-preset buttons (Global, Americas, …)
 * shown in the desktop header. Extracted from Header.tsx.
 * @module src/components/layout/header
 */

import { Globe } from "lucide-react";
import { dataBus } from "@/core/data/DataBus";
import { trackEvent } from "@/lib/analytics";

/** Camera preset regions rendered in the desktop header. */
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
 * @component RegionPresets
 * @description Emits `cameraPreset` events on the data bus when a region is
 * selected and records the selection for analytics.
 */
export function RegionPresets() {
    return (
      <>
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
      </>
    );
}
