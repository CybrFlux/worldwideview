"use client";

/**
 * @file PluginListItem.tsx
 * @description Memoized row rendering a single installed plugin plus its trust
 * badge and lifecycle actions. Extracted from PluginsTab.tsx.
 * @module src/components/panels/plugins
 */

import { memo } from "react";
import {
 Trash2, Download, PowerOff, Power, ShieldCheck, ShieldAlert, HardDrive
} from "lucide-react";
import { PluginIcon } from "@/components/common/PluginIcon";
import {
 getTrust, getIcon, getName, getVersion, type PluginRecord
} from "./usePluginRecords";

/** Trust indicator badge (built-in / verified / unverified). */
function TrustBadge({ trust }: { trust: string }) {
    if (trust === "built-in") {
        return (
          <span className="trust-badge trust-badge--builtin">
            <HardDrive size={9} />
            {' '}
            Local
          </span>
        );
    }
    if (trust === "verified") {
        return (
          <span className="trust-badge trust-badge--verified">
            <ShieldCheck size={9} />
            {' '}
            Verified
          </span>
        );
    }
    return (
      <span className="trust-badge trust-badge--unverified">
        <ShieldAlert size={9} />
        {' '}
        Unverified
      </span>
    );
}

interface PluginListItemProps {
    record: PluginRecord;
    /** Whether the current edition/user may manage plugins (shows actions). */
    canInstall: boolean;
    /** Render as a disabled-section row (adds the muted modifier). */
    disabled?: boolean;
    /** Available update version for this plugin, if any. */
    updateVersion?: string;
    /** True while this plugin is being removed/disabled/enabled. */
    isRemoving: boolean;
    /** True while this plugin is being updated. */
    isUpdating: boolean;
    onUninstall: (pluginId: string) => void;
    onDisable: (pluginId: string) => void;
    onEnable: (pluginId: string) => void;
    onUpdate: (pluginId: string, version: string) => void;
}

/**
 * @component PluginListItem
 * @description Presentational row for one plugin. Memoized so unaffected rows do
 * not re-render when sibling rows change state.
 */
function PluginListItemBase({
    record,
    canInstall,
    disabled = false,
    updateVersion,
    isRemoving,
    isUpdating,
    onUninstall,
    onDisable,
    onEnable,
    onUpdate,
}: PluginListItemProps) {
    const busy = isRemoving || isUpdating;
    const isMarketplace = record.version !== "built-in";
    const version = getVersion(record);

    return (
      <div className={`plugin-item ${disabled ? "plugin-item--disabled" : ""}`}>
        <span className="plugin-item__icon">
          <PluginIcon icon={getIcon(record)} size={18} />
        </span>
        <div className="plugin-item__info">
          <div className="plugin-item__header">
            <span className="plugin-item__name">
              {getName(record)}
            </span>
            {version && (
            <span className="plugin-item__version">
              v
              {version}
            </span>
            )}
          </div>
          <div className="plugin-item__meta">
            <TrustBadge trust={getTrust(record)} />
          </div>
        </div>
        {canInstall && (
          <div className="plugin-item__actions">
            {!disabled && updateVersion ? (
              <button
                className="plugin-item__update"
                onClick={() => onUpdate(record.pluginId, updateVersion)}
                disabled={busy}
                title={`Update to v${updateVersion}`}
              >
                <Download size={14} />
                Update (v
                {updateVersion}
                )
              </button>
            ) : (
              <>
                {disabled ? (
                  <button
                    className="plugin-item__enable"
                    onClick={() => onEnable(record.pluginId)}
                    disabled={busy}
                    title={`Enable ${record.pluginId}`}
                  >
                    <Power size={14} />
                  </button>
                ) : (
                  <button
                    className="plugin-item__disable"
                    onClick={() => onDisable(record.pluginId)}
                    disabled={busy}
                    title={`Disable ${record.pluginId}`}
                  >
                    <PowerOff size={14} />
                  </button>
                )}
                {isMarketplace && (
                  <button
                    className="plugin-item__uninstall"
                    onClick={() => onUninstall(record.pluginId)}
                    disabled={busy}
                    title={`Uninstall ${record.pluginId}`}
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </>
            )}
          </div>
        )}
      </div>
    );
}

export const PluginListItem = memo(PluginListItemBase);
