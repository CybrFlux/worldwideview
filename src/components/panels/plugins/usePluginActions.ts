"use client";

/**
 * @file usePluginActions.ts
 * @description Encapsulates plugin lifecycle mutations (uninstall / disable /
 * enable / update) and their transient UI state. Extracted from PluginsTab.tsx.
 * @module src/components/panels/plugins
 */

import { useState } from "react";
import { pluginManager } from "@/core/plugins/PluginManager";
import { useStore } from "@/core/state/store";
import { setPluginDisabled } from "@/core/plugins/pluginPreferences";
import { trackEvent } from "@/lib/analytics";
import type { PluginManifest } from "@/core/plugins/PluginManifest";

interface UsePluginActionsArgs {
    /** Reload the plugin record list after a mutation settles. */
    reload: () => Promise<void>;
}

export interface UsePluginActionsResult {
    removing: string | null;
    updates: Record<string, string>;
    checkingUpdates: boolean;
    updating: string | null;
    needsReload: boolean;
    handleUninstall: (pluginId: string) => Promise<void>;
    handleDisable: (pluginId: string) => Promise<void>;
    handleEnable: (pluginId: string) => Promise<void>;
    handleCheckUpdates: () => Promise<void>;
    handleUpdate: (pluginId: string, newVersion: string) => Promise<void>;
    handleUpdateAll: () => Promise<void>;
}

/**
 * @hook usePluginActions
 * @description Owns the imperative plugin management flows so the PluginsTab
 * orchestrator stays declarative.
 */
export function usePluginActions({ reload }: UsePluginActionsArgs): UsePluginActionsResult {
    const [removing, setRemoving] = useState<string | null>(null);
    const [updates, setUpdates] = useState<Record<string, string>>({});
    const [checkingUpdates, setCheckingUpdates] = useState(false);
    const [updating, setUpdating] = useState<string | null>(null);
    const [needsReload, setNeedsReload] = useState(false);

    const handleUninstall = async (pluginId: string) => {
        if (!confirm(`Uninstall "${pluginId}"?`))
            { return; }
        setRemoving(pluginId);
        try {
            await fetch("/api/marketplace/uninstall", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ pluginId }),
            });
            trackEvent("plugin-uninstall", { plugin: pluginId });
            setNeedsReload(true);
        } catch {
            setRemoving(null);
        }
    };

    const handleDisable = async (pluginId: string) => {
        setRemoving(pluginId);
        setPluginDisabled(pluginId, true);
        pluginManager.disablePlugin(pluginId);
        const state = useStore.getState();
        state.setLayerEnabled(pluginId, false);
        state.clearEntities(pluginId);
        state.setEntityCount(pluginId, 0);
        if (state.hoveredEntity?.pluginId === pluginId) state.setHoveredEntity(null, null);
        if (state.selectedEntity?.pluginId === pluginId) state.setSelectedEntity(null);
        setNeedsReload(true);
        trackEvent("plugin-disable", { plugin: pluginId });
        await reload();
        setRemoving(null);
    };

    const handleEnable = async (pluginId: string) => {
        setRemoving(pluginId);
        setPluginDisabled(pluginId, false);
        setNeedsReload(false);

        const alreadyRegistered = pluginManager.getPlugin(pluginId);
        if (!alreadyRegistered) {
            // Plugin was disabled at startup — its script was never loaded.
            // Hot-load the script so it's available; leave the layer toggle off.
            try {
                const res = await fetch("/api/marketplace/load");
                if (res.ok) {
                    const { manifests } = await res.json() as { manifests: PluginManifest[] };
                    const manifest = manifests.find((m) => m.id === pluginId);
                    if (manifest) {
                        await pluginManager.loadFromManifest(manifest);
                        useStore.getState().initLayer(pluginId, false);
                    }
                }
            } catch (err) {
                console.error("[PluginsTab] Failed to hot-load plugin:", pluginId, err);
            }
        }
        // Layer stays off — user controls it via the Data Layers toggle.

        trackEvent("plugin-enable", { plugin: pluginId });
        await reload();
        setRemoving(null);
    };

    const handleCheckUpdates = async () => {
        setCheckingUpdates(true);
        try {
            const res = await fetch("/api/marketplace/check-updates");
            if (res.ok) {
                const data = await res.json();
                setUpdates(data.updates || {});
                trackEvent("check-plugin-updates", { count: Object.keys(data.updates || {}).length });
            }
        } finally {
            setCheckingUpdates(false);
        }
    };

    const handleUpdate = async (pluginId: string, newVersion: string) => {
        setUpdating(pluginId);
        try {
            const res = await fetch("/api/marketplace/install", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ pluginId, version: newVersion }),
            });
            if (res.ok) {
                trackEvent("plugin-update", { plugin: pluginId, version: newVersion });
                setUpdates((prev) => {
                    const next = { ...prev };
                    delete next[pluginId];
                    return next;
                });
                setUpdating(null);
                setNeedsReload(true);
            } else {
                setUpdating(null);
                alert("Failed to update plugin.");
            }
        } catch {
            setUpdating(null);
            alert("Network error during update.");
        }
    };

    const handleUpdateAll = async () => {
        const updateKeys = Object.keys(updates);
        if (updateKeys.length === 0) return;

        let allSuccess = true;
        for (const pluginId of updateKeys) {
            setUpdating(pluginId);
            try {
                const res = await fetch("/api/marketplace/install", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ pluginId, version: updates[pluginId] }),
                });
                if (res.ok) {
                    trackEvent("plugin-update", { plugin: pluginId, version: updates[pluginId] });
                    setUpdates((prev) => {
                        const next = { ...prev };
                        delete next[pluginId];
                        return next;
                    });
                } else {
                    allSuccess = false;
                }
            } catch {
                allSuccess = false;
            }
        }
        setUpdating(null);
        if (!allSuccess) {
            alert("Some updates failed.");
        } else {
            setNeedsReload(true);
        }
    };

    return {
        removing,
        updates,
        checkingUpdates,
        updating,
        needsReload,
        handleUninstall,
        handleDisable,
        handleEnable,
        handleCheckUpdates,
        handleUpdate,
        handleUpdateAll,
    };
}
