"use client";

/**
 * @file ReloadBanner.tsx
 * @description Amber notice prompting the user to reload after a plugin change
 * that requires a fresh app boot. Extracted from PluginsTab.tsx.
 * @module src/components/panels/plugins
 */

/**
 * @component ReloadBanner
 * @description Renders the "changes require a reload" banner with a reload action.
 */
export function ReloadBanner() {
    return (
      <div style={{
                padding: "var(--space-md)",
                backgroundColor: "rgba(245, 158, 11, 0.1)",
                border: "1px solid rgba(245, 158, 11, 0.3)",
                borderRadius: "var(--radius-md)",
                marginBottom: "var(--space-md)",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexShrink: 0
            }}
      >
        <span style={{ fontSize: "12px", color: "var(--accent-amber)" }}>Changes require a reload.</span>
        <button
          onClick={() => window.location.reload()}
          style={{
                        padding: "4px 10px",
                        backgroundColor: "rgba(245, 158, 11, 0.15)",
                        border: "1px solid rgba(245, 158, 11, 0.3)",
                        borderRadius: "var(--radius-sm)",
                        cursor: "pointer",
                        fontSize: "11px",
                        color: "var(--accent-amber)",
                        fontWeight: 600
                    }}
        >
          Reload App
        </button>
      </div>
    );
}
