/* eslint-disable no-console */
import type { WorldPlugin, GeoEntity, PluginContext } from "@/core/plugins/PluginTypes";
import { pollingManager } from "@/core/data/PollingManager";
import { cacheLayer } from "@/core/data/CacheLayer";
import { dataBus } from "@/core/data/DataBus";

/**
 * ManagedPlugin represents the internal state and instance of a registered data source.
 * It wraps the raw WorldPlugin with system-level tracking for its enabled status,
 * current data snapshot (entities), and the execution context provided by the manager.
 */
export interface ManagedPlugin {
    plugin: WorldPlugin;
    enabled: boolean;
    entities: GeoEntity[];
    context: PluginContext;
}

/**
 * Dependencies the polling callback closes over, supplied by PluginManager so
 * this module never reaches back into the manager's private registry.
 */
export interface PollingDeps {
    /** Looks up the current managed record for a plugin (or undefined if gone). */
    getManaged: (pluginId: string) => ManagedPlugin | undefined;
    /** Routes freshly fetched entities through the manager's data pipeline. */
    onDataUpdate: (pluginId: string, entities: GeoEntity[]) => void;
}

/**
 * Registers a plugin's polling loop with the PollingManager. On each tick the
 * plugin is fetched only while it is still registered and enabled; fetch
 * errors are reported through the plugin's own `onError` and the loading flag
 * is cleared, but never re-thrown (that would surface as an unhandled
 * rejection inside PollingManager with no added benefit).
 */
export function registerPluginPolling(plugin: WorldPlugin, deps: PollingDeps): void {
    pollingManager.register(
        plugin.id,
        plugin.getPollingInterval(),
        async () => {
            const managed = deps.getManaged(plugin.id);
            if (!managed || !managed.enabled) return;
            try {
                const entities = await plugin.fetch(managed.context.timeRange);
                deps.onDataUpdate(plugin.id, entities);
            } catch (err: unknown) {
                dataBus.emit("layerLoadingChanged", { pluginId: plugin.id, loading: false });
                managed.context.onError(err instanceof Error ? err : new Error(String(err)));
                // Do not re-throw: onError already handled reporting.
                // Re-throwing would produce an unhandled rejection in PollingManager
                // with no additional benefit.
            }
        },
    );
}

/**
 * Attempts an immediate cache hydration for a plugin so the UI feels
 * instantaneous on enable: checks the fast in-memory cache first, then falls
 * back to the persistent (IndexedDB/localStorage) layer.
 *
 * @returns The cached entities, or null if nothing is cached yet.
 */
export async function hydrateFromCache(pluginId: string): Promise<GeoEntity[] | null> {
    let cached = cacheLayer.get(pluginId);
    if (!cached) {
        cached = await cacheLayer.getFromPersistent(pluginId);
    }
    return cached ?? null;
}

/**
 * Tears down every managed plugin: stops all polling and calls `destroy()` on
 * each plugin instance, swallowing individual destroy errors so one bad plugin
 * cannot block the rest of shutdown. The caller is responsible for clearing its
 * own registry map afterwards.
 */
export function destroyManagedPlugins(plugins: Iterable<ManagedPlugin>): void {
    pollingManager.stopAll();
    for (const managed of plugins) {
        try {
            managed.plugin.destroy();
        } catch {
            // Ignore destroy errors
        }
    }
}
