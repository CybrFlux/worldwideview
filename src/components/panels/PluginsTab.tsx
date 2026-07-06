"use client";

/**
 * @file PluginsTab.tsx
 * @description Advanced management interface for the plugin ecosystem.
 * Handles discovery, installation, updates, and lifecycle management of
 * both built-in and marketplace plugins. Orchestrates the plugins/* hooks
 * and presentational components.
 * @module src/components/panels
 */

import { useCallback } from "react";
import { RefreshCw, Download } from "lucide-react";
import { MarketplaceConnect } from "./MarketplaceConnect";
import { usePluginRecords } from "./plugins/usePluginRecords";
import { usePluginActions } from "./plugins/usePluginActions";
import { PluginListItem } from "./plugins/PluginListItem";
import { ReloadBanner } from "./plugins/ReloadBanner";
import { BrowseLink } from "./plugins/BrowseLink";
import "./PluginsTab.css";

/**
 * @component PluginsTab
 * @description The marketplace and plugin management view.
 * Facilitates asynchronous plugin operations (install/uninstall/update)
 * and verifies integrity via trust badges.
 */
export function PluginsTab() {
    const { plugins, canInstall, reload } = usePluginRecords();
    const {
        removing, updates, checkingUpdates, updating, needsReload,
        handleUninstall, handleDisable, handleEnable,
        handleCheckUpdates, handleUpdate, handleUpdateAll,
    } = usePluginActions({ reload });

    const onUninstall = useCallback((id: string) => { void handleUninstall(id); }, [handleUninstall]);
    const onDisable = useCallback((id: string) => { void handleDisable(id); }, [handleDisable]);
    const onEnable = useCallback((id: string) => { void handleEnable(id); }, [handleEnable]);
    const onUpdate = useCallback((id: string, v: string) => { void handleUpdate(id, v); }, [handleUpdate]);

    const enabled = plugins.filter((p) => p.enabled !== false);
    const disabled = plugins.filter((p) => p.enabled === false);

    if (plugins.length === 0) {
        return (
          <div className="plugins-tab">
            <MarketplaceConnect />
            <div className="plugins-tab__empty">
              <div className="plugins-tab__empty-icon">🧩</div>
              <div>No plugins installed yet</div>
            </div>
            <BrowseLink />
          </div>
        );
    }

    return (
      <div className="plugins-tab">
        <MarketplaceConnect />
        {needsReload && <ReloadBanner />}
        <div className="plugins-tab__list">
          {enabled.map((record) => (
            <PluginListItem
              key={record.pluginId}
              record={record}
              canInstall={canInstall}
              updateVersion={updates[record.pluginId]}
              isRemoving={removing === record.pluginId}
              isUpdating={updating === record.pluginId}
              onUninstall={onUninstall}
              onDisable={onDisable}
              onEnable={onEnable}
              onUpdate={onUpdate}
            />
          ))}

          {disabled.length > 0 && (
            <>
              <div className="plugins-tab__section-title">Disabled</div>
              {disabled.map((record) => (
                <PluginListItem
                  key={record.pluginId}
                  record={record}
                  canInstall={canInstall}
                  disabled
                  isRemoving={removing === record.pluginId}
                  isUpdating={updating === record.pluginId}
                  onUninstall={onUninstall}
                  onDisable={onDisable}
                  onEnable={onEnable}
                  onUpdate={onUpdate}
                />
              ))}
            </>
          )}
        </div>

        {canInstall && (
        <div className="plugins-tab__actions-bottom">
          <BrowseLink />

          <button
            className="plugins-tab__check-updates"
            onClick={handleCheckUpdates}
            disabled={checkingUpdates}
          >
            <RefreshCw size={14} className={checkingUpdates ? "spinning" : ""} />
            {checkingUpdates ? "Checking..." : "Check for Updates"}
          </button>

          {Object.keys(updates).length > 1 && (
          <button
            className="plugins-tab__update-all"
            onClick={handleUpdateAll}
            disabled={updating !== null}
          >
            <Download size={14} />
            Update All (
            {Object.keys(updates).length}
            )
          </button>
                    )}
        </div>
            )}
      </div>
    );
}
