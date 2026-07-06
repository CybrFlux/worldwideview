"use client";

/**
 * @file usePluginRecords.ts
 * @description Loads the merged list of installed plugin records (DB + built-in +
 * local) and derives display metadata. Extracted from PluginsTab.tsx.
 * @module src/components/panels/plugins
 */

import { useCallback, useEffect, useState } from "react";
import type { ComponentType } from "react";
import { pluginManager } from "@/core/plugins/PluginManager";
import { getDisabledPluginIds } from "@/core/plugins/pluginPreferences";
import { isPluginInstallEnabled } from "@/core/edition";

/** A single installed-plugin record as surfaced in the plugins tab. */
export interface PluginRecord {
    pluginId: string;
    version: string;
    config: string;
    installedAt: string;
    enabled?: boolean;
}

/** Resolve the trust tier of a record (built-in / verified / unverified). */
export function getTrust(record: PluginRecord): string {
    if (record.version === "built-in") return "built-in";
    try {
        return JSON.parse(record.config).trust ?? "unverified";
    } catch {
        return "unverified";
    }
}

/** Resolve the icon for a record, preferring the live managed plugin. */
export function getIcon(record: PluginRecord): string | ComponentType<{ size?: number; color?: string }> {
    const managed = pluginManager.getPlugin(record.pluginId);
    if (managed) return managed.plugin.icon ?? "📦";
    try {
        return JSON.parse(record.config).icon ?? "📦";
    } catch {
        return "📦";
    }
}

/** Resolve the display name for a record, preferring the live managed plugin. */
export function getName(record: PluginRecord): string {
    const managed = pluginManager.getPlugin(record.pluginId);
    if (managed) return managed.plugin.name;
    try {
        return JSON.parse(record.config).name ?? record.pluginId;
    } catch {
        return record.pluginId;
    }
}

/** Resolve the version label, falling back to the manifest for built-ins. */
export function getVersion(record: PluginRecord): string {
    if (record.version !== "built-in") return record.version;
    return pluginManager.getManifest(record.pluginId)?.version ?? "";
}

export interface UsePluginRecordsResult {
    /** Merged list of plugin records. */
    plugins: PluginRecord[];
    /** Whether the current edition/user may install & manage plugins. */
    canInstall: boolean;
    /** Reload the record list from the marketplace status endpoint. */
    reload: () => Promise<void>;
}

/**
 * @hook usePluginRecords
 * @description Fetches marketplace status, merges in built-in/local plugins that
 * lack a DB record, and applies the localStorage disabled state.
 */
export function usePluginRecords(): UsePluginRecordsResult {
    const [plugins, setPlugins] = useState<PluginRecord[]>([]);
    const [canInstall, setCanInstall] = useState<boolean>(isPluginInstallEnabled);

    const reload = useCallback(async () => {
        try {
            const res = await fetch("/api/marketplace/status");
            if (!res.ok) return;
            const data = await res.json();
            const dbPlugins: PluginRecord[] = data.plugins ?? [];
            const dbPluginMap = new Map(dbPlugins.map((p) => [p.pluginId, p]));

            // Add built-in and local plugins that don't have a DB record yet
            const disabledIds = getDisabledPluginIds();
            const allManaged = pluginManager.getAllPlugins();
            for (const managed of allManaged) {
                if (!dbPluginMap.has(managed.plugin.id)) {
                    dbPlugins.push({
                        pluginId: managed.plugin.id,
                        version: "built-in",
                        config: "{}",
                        installedAt: new Date().toISOString(),
                        enabled: !disabledIds.has(managed.plugin.id)
                    });
                }
            }

            // Apply localStorage disabled state to all records
            dbPlugins.forEach((p) => {
                if (disabledIds.has(p.pluginId)) p.enabled = false;
            });

            setPlugins(dbPlugins);
            if (typeof data.canManagePlugins === "boolean") {
                setCanInstall(data.canManagePlugins);
            }
        } catch {
            /* non-critical */
        }
    }, []);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        reload();
    }, [reload]);

    return { plugins, canInstall, reload };
}
