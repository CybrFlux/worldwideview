/* eslint-disable no-console */
import type { WorldPlugin, GeoEntity, PluginContext } from "@/core/plugins/PluginTypes";
import { useStore } from "@/core/state/store";
import { trackEvent } from "@/lib/analytics";
import { resolveEngineUrl } from "@/core/data/resolveEngineUrl";
import { dataBus } from "@/core/data/DataBus";

/**
 * Converts a raw WebSocket engine URL into the http(s) base URL used for the
 * plugin's initial REST fetch. Strips a trailing `/stream` and upgrades the
 * ws/wss scheme to http/https.
 */
function toHttpBaseUrl(engineUrl: string): string {
    return engineUrl
        .replace(/\/stream$/, "")
        .replace(/^ws:\/\//, "http://")
        .replace(/^wss:\/\//, "https://");
}

/**
 * Gathers `NEXT_PUBLIC_WWV_PLUGIN_*` environment variables into the flat
 * `env` map exposed to a plugin via `ctx.env` (with the prefix stripped).
 *
 * Next.js only inlines `process.env.NEXT_PUBLIC_*` at known static reference
 * sites, so `Object.entries(process.env)` can come back empty in the browser
 * bundle even when the keys are set at build time. Known keys are therefore
 * also injected explicitly via static references — add new ones here as they
 * are introduced.
 */
function collectPluginEnv(pluginId: string): Record<string, string> {
    const envVars: Record<string, string> = {};
    if (typeof process !== "undefined" && process.env) {
        for (const [key, value] of Object.entries(process.env)) {
            if (key.startsWith("NEXT_PUBLIC_WWV_PLUGIN_")) {
                envVars[key.replace("NEXT_PUBLIC_WWV_PLUGIN_", "")] = value || "";
            }
        }
    }

    // Explicit static references for keys the bundler may not expose on the
    // runtime process.env object.
    const rawEngineUrl = process.env.NEXT_PUBLIC_WWV_PLUGIN_DATA_ENGINE_URL;
    const httpEngineUrl = rawEngineUrl ? toHttpBaseUrl(rawEngineUrl) : undefined;

    const explicitVars: Record<string, string | undefined> = {
        DATA_ENGINE_URL: httpEngineUrl,
    };
    for (const [k, v] of Object.entries(explicitVars)) {
        if (v && !envVars[k]) envVars[k] = v;
    }

    if (Object.keys(envVars).length > 0) {
        console.debug(`[PluginManager] Injected ${Object.keys(envVars).length} custom env vars into "${pluginId}"`);
    }

    return envVars;
}

/**
 * Dependencies the {@link PluginContext} closes over. Kept as an explicit
 * object so the factory has no hidden coupling to PluginManager internals.
 */
export interface PluginContextDeps {
    /** Routes a plugin's fresh entities back through the manager's data pipeline. */
    onDataUpdate: (pluginId: string, entities: GeoEntity[]) => void;
}

/**
 * Builds the execution {@link PluginContext} for a plugin: resolves the Data
 * Engine URLs, injects `NEXT_PUBLIC_WWV_PLUGIN_*` env vars, wires the
 * data-update and error callbacks, and exposes the store-backed accessors.
 *
 * Pure factory — it holds no state. The manager owns the plugin registry and
 * passes in {@link PluginContextDeps.onDataUpdate} so this module stays free of
 * back-references into PluginManager.
 */
export function createPluginContext(plugin: WorldPlugin, deps: PluginContextDeps): PluginContext {
    const envVars = collectPluginEnv(plugin.id);
    const edition = (process.env.NEXT_PUBLIC_WWV_EDITION || "local") as "local" | "cloud" | "demo";
    const apiBaseUrl = toHttpBaseUrl(resolveEngineUrl(plugin.id));

    return {
        apiBaseUrl,
        getEngineUrl: () => toHttpBaseUrl(resolveEngineUrl(plugin.id)),
        env: envVars,
        edition,
        timeRange: {
            start: new Date(Date.now() - 24 * 60 * 60 * 1000),
            end: new Date(),
        },
        onDataUpdate: (entities) => {
            deps.onDataUpdate(plugin.id, entities);
        },
        onError: (error) => {
            // "Failed to fetch" is a non-fatal best-effort HTTP cold-start pull
            // that WS-native plugins attempt before the WebSocket delivers data.
            // Downgrade to warn to avoid alarming noise; the WS pipeline handles
            // actual data delivery independently.
            const isNonFatalFetch =
                error instanceof TypeError && error.message === "Failed to fetch";
            if (isNonFatalFetch) {
                console.warn("[Plugin:%s] Non-fatal initial fetch failed (WS will deliver data): %s", plugin.id, error.message);
                return;
            }
            console.error("[Plugin:%s]", plugin.id, error);
            trackEvent("plugin-error", { plugin: plugin.id, error: error.message });
            dataBus.emit("pluginError", { pluginId: plugin.id, message: `[${plugin.name || plugin.id}] ${error.message}`, error });
        },
        getPluginSettings: <T = unknown>(pluginId: string) => useStore.getState().dataConfig.pluginSettings[pluginId] as T | undefined,
        isPlaybackMode: () => useStore.getState().isPlaybackMode,
        getCurrentTime: () => useStore.getState().currentTime,
    };
}
