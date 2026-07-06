"use client";

/**
 * @file BottomDock.tsx
 * @description Always-visible dock of bottom-panel launcher buttons (Timeline +
 * any enabled plugin that provides a bottom panel). Extracted from
 * BottomPanelManager and memoized so it does not re-render on every data poll —
 * it subscribes only to the active panel and to a signature of the enabled
 * dockable plugins, not to the whole layers map.
 * @module src/components/layout
 */

import { memo, useMemo } from "react";
import { useStore } from "@/core/state/store";
import { pluginManager } from "@/core/plugins/PluginManager";

/**
 * Build a stable signature of the plugin IDs that are both dockable and enabled.
 * Returning a primitive string keeps the store subscription from re-rendering on
 * unrelated layer-state churn (e.g. entity-count updates every poll).
 */
function selectEnabledDockableSignature(layers: Record<string, { enabled: boolean }>): string {
    return pluginManager.getAllPlugins()
        .filter((p) => p.plugin.getBottomPanelComponent !== undefined && layers[p.plugin.id]?.enabled)
        .map((p) => p.plugin.id)
        .join(",");
}

/**
 * @component BottomDock
 * @description Renders the Timeline launcher and one launcher per enabled
 * dockable plugin. Toggling a launcher opens/closes the corresponding panel.
 */
function BottomDockBase() {
    const activeBottomPanel = useStore((s) => s.activeBottomPanel);
    const setActiveBottomPanel = useStore((s) => s.setActiveBottomPanel);
    const enabledSignature = useStore((s) => selectEnabledDockableSignature(s.layers));

    const dockablePlugins = useMemo(() => (
        enabledSignature
            ? enabledSignature.split(",").map((id) => pluginManager.getPlugin(id)?.plugin).filter((p): p is NonNullable<typeof p> => Boolean(p))
            : []
    ), [enabledSignature]);

    return (
      <div className={`bottom-panel-dock ${!activeBottomPanel ? "floating-pills" : ""}`}>
        <button
          className={`dock-btn ${activeBottomPanel === "timeline" ? "active" : ""}`}
          onClick={() => setActiveBottomPanel(activeBottomPanel === "timeline" ? null : "timeline")}
          title="Timeline"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" />
            <polyline points="12 6 12 12 16 14" />
          </svg>
          <span className="dock-btn-label">Timeline</span>
        </button>

        {dockablePlugins.map((plugin) => (
          <button
            key={plugin.id}
            className={`dock-btn ${activeBottomPanel === plugin.id ? "active" : ""}`}
            onClick={() => setActiveBottomPanel(activeBottomPanel === plugin.id ? null : plugin.id)}
            title={plugin.name || plugin.id}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
              <path d="M3 9h18" />
            </svg>
            <span className="dock-btn-label">{plugin.name || plugin.id}</span>
          </button>
        ))}
      </div>
    );
}

export const BottomDock = memo(BottomDockBase);
