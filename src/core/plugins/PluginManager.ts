/* eslint-disable no-console */
import type {
    WorldPlugin,
    GeoEntity,
    TimeRange,
} from "@/core/plugins/PluginTypes";
import type { PluginManifest } from "@/core/plugins/PluginManifest";
import { loadPluginFromManifest } from "@/core/plugins/loadPluginFromManifest";
import { dataBus } from "@/core/data/DataBus";
import { pollingManager } from "@/core/data/PollingManager";
import { cacheLayer } from "@/core/data/CacheLayer";
import { fetchLocalEngineManifest } from "@/core/data/engineManifest";
import { pluginRegistry } from "@/core/plugins/PluginRegistry";
import { createPluginContext } from "@/core/plugins/pluginContextFactory";
import {
    type ManagedPlugin,
    registerPluginPolling,
    hydrateFromCache,
    destroyManagedPlugins,
} from "@/core/plugins/pluginLifecycle";

/**
 * PluginManager is the central orchestrator for the entire data ingestion pipeline.
 * It is responsible for the full lifecycle of data sources—from initial registration
 * and environment injection to polling orchestration, data caching, and routing
 * snapshots to the global state and event bus.
 *
 * Mechanics are delegated to focused modules so this class stays an orchestrator:
 * the execution context is built by `pluginContextFactory`, and polling/cache/
 * teardown helpers live in `pluginLifecycle`.
 */
class PluginManager {
    private plugins: Map<string, ManagedPlugin> = new Map();
    private loadedManifests: Map<string, PluginManifest> = new Map();
    private initialized = false;
    private configCacheMaxAge = 3600000;

    /**
     * Initializes the PluginManager and prepares the persistent cache layer.
     * This must be called before any plugins are enabled to ensure that
     * initial data hydration from IndexedDB/Localstorage is possible.
     *
     * @returns A promise that resolves once the cache layer is ready.
     */
    async init(): Promise<void> {
        if (this.initialized) return;
        await cacheLayer.init();

        dataBus.on("dynamicPluginCreate", async ({ plugin, autoEnable }) => {
            try {
                await this.registerPlugin(plugin);
                pluginRegistry.register(plugin);
                if (autoEnable) {
                    this.enablePlugin(plugin.id);
                }
            } catch (err) {
                console.error(`[PluginManager] Failed to create dynamic plugin ${plugin.id}:`, err);
                const toastStr = `Failed to load ${plugin.name}`;
                dataBus.emit("pluginError", { pluginId: plugin.id, message: toastStr });
            }
        });

        dataBus.on("dynamicPluginRemove", ({ pluginId }) => {
            this.unregisterPlugin(pluginId);
            pluginRegistry.unregister(pluginId);
        });

        this.initialized = true;
    }

    /**
     * Registers a new plugin and establishes its execution environment: builds
     * the {@link PluginContext} via the context factory, stores the managed
     * record, initializes the plugin, and registers its polling loop.
     *
     * @param plugin - The WorldPlugin instance to onboard into the manager.
     */
    async registerPlugin(plugin: WorldPlugin): Promise<void> {
        if (this.plugins.has(plugin.id)) {
            console.warn(`[PluginManager] Plugin "${plugin.id}" already registered`);
            return;
        }

        const context = createPluginContext(plugin, {
            onDataUpdate: (pluginId, entities) => this.handleDataUpdate(pluginId, entities),
        });

        this.plugins.set(plugin.id, {
            plugin,
            enabled: false,
            entities: [],
            context,
        });

        try {
            await plugin.initialize(context);
        } catch (err) {
            console.error(`[PluginManager] Failed to initialize "${plugin.id}":`, err);
        }

        // Emit an event that a plugin was registered so the external store can assign default polling intervals
        dataBus.emit("pluginRegistered", {
            pluginId: plugin.id,
            defaultInterval: plugin.getPollingInterval()
        });

        registerPluginPolling(plugin, {
            getManaged: (pluginId) => this.plugins.get(pluginId),
            onDataUpdate: (pluginId, entities) => this.handleDataUpdate(pluginId, entities),
        });
    }

    /**
     * Activates a plugin: hydrates from cache immediately so the UI feels
     * instant, then starts the polling manager for background fetching.
     *
     * @param pluginId - The unique identifier of the plugin to enable.
     */
    async enablePlugin(pluginId: string): Promise<void> {
        const start = performance.now();
        console.debug(`[PluginManager] enablePlugin called for ${pluginId}`);
        // Ensure local manifest is fetched so we don't accidentally fall back to cloud if toggled too fast
        await fetchLocalEngineManifest();
        console.debug(`[PluginManager] Manifest fetched for ${pluginId}. Took ${(performance.now() - start).toFixed(2)}ms`);

        const managed = this.plugins.get(pluginId);
        if (!managed) {
            console.error(`[PluginManager] Plugin ${pluginId} not found in managed plugins`);
            return;
        }
        managed.enabled = true;

        // Signal that data is loading
        dataBus.emit("layerLoadingChanged", { pluginId, loading: true });

        // Try to load from cache immediately so UI feels responsive
        const cached = await hydrateFromCache(pluginId);

        // If still enabled and we got cached data, emit it
        if (cached && managed.enabled) {
            managed.entities = cached;
            dataBus.emit("dataUpdated", { pluginId, entities: cached });
        }

        pollingManager.start(pluginId);
        console.debug(`[PluginManager] Emitting layerToggled true for ${pluginId}. Total setup took ${(performance.now() - start).toFixed(2)}ms`);
        dataBus.emit("layerToggled", { pluginId, enabled: true });
    }

    /**
     * Deactivates a plugin: stops polling, clears its entity buffer, and
     * notifies the UI to remove the corresponding layer from the globe.
     *
     * @param pluginId - The unique identifier of the plugin to disable.
     */
    disablePlugin(pluginId: string): void {
        console.debug(`[PluginManager] disablePlugin called for ${pluginId}`);
        const managed = this.plugins.get(pluginId);
        if (!managed) {
            console.error(`[PluginManager] Plugin ${pluginId} not found during disable`);
            return;
        }
        managed.enabled = false;
        managed.entities = [];
        pollingManager.stop(pluginId);
        console.debug(`[PluginManager] Emitting layerToggled false for ${pluginId}`);
        dataBus.emit("layerToggled", { pluginId, enabled: false });
        dataBus.emit("dataUpdated", { pluginId, entities: [] });
    }

    /** De-registers a plugin, ceasing all activity and removing it from the store. */
    unregisterPlugin(pluginId: string): void {
        console.debug(`[PluginManager] unregisterPlugin called for ${pluginId}`);
        this.disablePlugin(pluginId);
        this.plugins.delete(pluginId);
        cacheLayer.invalidate(pluginId);
        dataBus.emit("pluginUnregistered", { pluginId });
    }

    /** Toggles a plugin's enabled state (used by Layers/Marketplace UI switches). */
    togglePlugin(pluginId: string): void {
        const managed = this.plugins.get(pluginId);
        if (!managed) return;
        if (managed.enabled) this.disablePlugin(pluginId);
        else this.enablePlugin(pluginId);
    }

    /**
     * Manually triggers a data fetch for a plugin, bypassing the polling
     * interval (timeline scrubbing, playback, on-demand refresh).
     *
     * @param pluginId - The ID of the plugin to refresh.
     * @param timeRange - The new temporal window for the data request.
     */
    async fetchForPlugin(pluginId: string, timeRange: TimeRange): Promise<void> {
        const managed = this.plugins.get(pluginId);
        if (!managed || !managed.enabled) return;
        managed.context.timeRange = timeRange;
        const entities = await managed.plugin.fetch(timeRange);
        this.handleDataUpdate(pluginId, entities);
    }

    /** Returns the management wrapper for a specific plugin ID, or undefined. */
    getPlugin(pluginId: string): ManagedPlugin | undefined {
        return this.plugins.get(pluginId);
    }

    /** Returns every managed plugin in the system. */
    getAllPlugins(): ManagedPlugin[] {
        return Array.from(this.plugins.values());
    }

    /** Returns all currently enabled plugins (the source for the render loop). */
    getEnabledPlugins(): ManagedPlugin[] {
        return this.getAllPlugins().filter((p) => p.enabled);
    }

    /** Returns the current entity snapshot for a specific plugin. */
    getEntities(pluginId: string): GeoEntity[] {
        return this.plugins.get(pluginId)?.entities ?? [];
    }

    /** Aggregates all entities from all enabled plugins into a single array. */
    getAllEntities(): GeoEntity[] {
        return this.getEnabledPlugins().flatMap((p) => p.entities);
    }

    /**
     * Updates the time range for all enabled plugins, refetching each so every
     * data source reflects the same temporal slice. Settles after all attempts.
     *
     * @param timeRange - The global time range to apply.
     */
    async updateTimeRange(timeRange: TimeRange): Promise<void> {
        const promises = this.getEnabledPlugins().map((managed) => this.fetchForPlugin(managed.plugin.id, timeRange));
        await Promise.allSettled(promises);
    }

    /** Sets the maximum age (ms) for cached entities before a fresh fetch. */
    setCacheMaxAge(age: number): void {
        this.configCacheMaxAge = age;
    }

    /**
     * Resolves a plugin manifest into a live instance and registers it.
     * This is the core engine for the marketplace and dynamic loading,
     * instantiating the correct loader strategy (Static, Proxied, etc.)
     * based on the manifest declarations.
     *
     * @param manifest - The PluginManifest configuration to load.
     * @returns A promise that resolves when the plugin is fully registered and initialized.
     */
    async loadFromManifest(manifest: PluginManifest): Promise<void> {
        const plugin = await loadPluginFromManifest(manifest);
        if (manifest.id && plugin.id !== manifest.id) {
            console.warn(`[PluginManager] Overriding plugin ID from internal '${plugin.id}' to manifest ID '${manifest.id}'`);
            plugin.id = manifest.id;
        }
        this.loadedManifests.set(manifest.id, manifest);
        await this.registerPlugin(plugin);
    }

    /** Retrieves the original manifest used to load a specific plugin. */
    getManifest(pluginId: string): PluginManifest | undefined {
        return this.loadedManifests.get(pluginId);
    }

    /**
     * Tears down the entire plugin management system.
     * Stops all polling, calls destroy on all plugins, and clears the registry.
     * Essential for hot-module reloading and clean application shutdown.
     */
    destroy(): void {
        destroyManagedPlugins(this.plugins.values());
        this.plugins.clear();
    }

    /**
     * Internal data-flow hub: stores the new entities, writes them through the
     * cache layer, emits `dataUpdated`, and clears the UI loading indicator.
     *
     * @param pluginId - The ID of the plugin providing the update.
     * @param entities - The new array of GeoEntities.
     */
    private handleDataUpdate(pluginId: string, entities: GeoEntity[]): void {
        const managed = this.plugins.get(pluginId);
        if (!managed) return;
        managed.entities = entities;

        cacheLayer.set(pluginId, entities, this.configCacheMaxAge);
        dataBus.emit("dataUpdated", { pluginId, entities });

        // Clear loading indicator once first data arrives
        dataBus.emit("layerLoadingChanged", { pluginId, loading: false });
    }
}

export const pluginManager = new PluginManager();
